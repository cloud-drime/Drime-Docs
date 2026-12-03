import {CommentAddIcon, CommentsIcon, CopyLineIcon, DeleteIcon, ExternalLinkIcon, LinkIcon, PencilLineIcon, TickSquareIcon} from '@drime-docs/icons';
import {toast} from '../../../ui';
import {message} from '../../../i18n';
import type {CommandContext, OfficeCommand} from '../../../commands/command';
import {lazyModule} from '../../../shell/deferred';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {useCanComment, useCommentsPanelOpen} from '../../../comments/store';
import {useCanEditCells, useCellInfo} from '../cell-state';
import type {LinkInfo} from './link-dialog';
import {openLink} from './links';
import {type ActiveCell, COMPOSER_KEY, type CommentDisplay, REPLY_KEY, useCommentDisplay} from './state';

export const linkDialog = lazyModule(() => import('./link-dialog'));

function host<T = unknown>(context: CommandContext, command: string, ...args: unknown[]) {
  return context.engine.client.host<T>(command, ...args);
}

async function addComment(context: CommandContext) {
  const anchor = await host<ActiveCell>(context, 'cellCommentAnchor');
  if (!anchor?.canComment) return;
  if (anchor.existing) {
    await host(context, 'reviewCommentShow', {id: anchor.existing});
    context.engine.store.set(REPLY_KEY, {id: anchor.existing, at: Date.now()});
    return;
  }
  context.engine.store.set(COMPOSER_KEY, {...anchor, at: Date.now()});
}

function displayOf(context: CommandContext): CommentDisplay {
  return (context.engine.store.get('cell:comment-display')?.[0] as CommentDisplay | undefined) ?? {marks: true, resolved: false};
}

async function editLink(context: CommandContext) {
  const info = await host<LinkInfo | null>(context, 'cellLinkInfo');
  if (info) await openEngineDialog(context.engine, (await linkDialog()).LinkDialog, {info});
}

function activeLink(context: CommandContext) {
  return (context.engine.store.get('cell:active-cell')?.[0] as ActiveCell | null | undefined)?.link ?? null;
}

const useHasLink = () => useCellInfo(info => !!info.Hyperlink, false);

function useLinkEditable() {
  const hasLink = useHasLink();
  const canEdit = useCanEditCells();
  return hasLink && canEdit;
}

export const REVIEW_COMMANDS: OfficeCommand[] = [
  {
    id: 'review.add-comment',
    label: message('Add comment'),
    icon: <CommentAddIcon size="sm" />,
    shortcut: {key: 'M', mod: true, alt: true},
    upstream: 'DocumentHolder.onAddComment',
    useCommandState: () => ({enabled: useCanComment()}),
    run: addComment,
  },
  {
    id: 'review.comments-panel',
    label: message('Comments'),
    icon: <CommentsIcon size="sm" />,
    shortcut: {key: 'H', mod: true, shift: true},
    upstream: 'LeftMenu.onShortcut.comments',
    useCommandState: () => ({checked: useCommentsPanelOpen()}),
    run: ({open}) => open('panel:comments'),
  },
  {
    id: 'review.show-comments',
    label: message('Show comment marks'),
    icon: <CommentsIcon size="sm" />,
    upstream: 'Main.applySettings.livecomment',
    useCommandState: () => ({checked: useCommentDisplay().marks}),
    run: context => host(context, 'cellCommentDisplay', {marks: !displayOf(context).marks}),
  },
  {
    id: 'review.resolved-comments',
    label: message('Show resolved comments'),
    icon: <TickSquareIcon size="sm" />,
    upstream: 'Main.applySettings.resolvedcomment',
    useCommandState: () => {
      const display = useCommentDisplay();
      return {checked: display.resolved, enabled: display.marks};
    },
    run: context => host(context, 'cellCommentDisplay', {resolved: !displayOf(context).resolved}),
  },
  {
    id: 'insert.link',
    label: message('Link'),
    icon: <LinkIcon size="sm" />,
    shortcut: {key: 'K', mod: true},
    edits: true,
    upstream: 'DocumentHolder.onInsHyperlink',
    useCommandState: () => ({enabled: useCanEditCells()}),
    run: editLink,
  },
  {
    id: 'link.edit',
    label: message('Edit link'),
    icon: <PencilLineIcon size="sm" />,
    edits: true,
    upstream: 'DocumentHolder.onInsHyperlink',
    useCommandState: () => ({enabled: useLinkEditable()}),
    run: editLink,
  },
  {
    id: 'link.open',
    label: message('Open link'),
    icon: <ExternalLinkIcon size="sm" />,
    upstream: 'DocumentHolder.onApiHyperlinkClick',
    useCommandState: () => ({enabled: useHasLink()}),
    run: context => {
      const link = activeLink(context);
      if (link?.internal) return host(context, 'cellLinkFollow');
      if (link?.url) return openLink(context.engine, link.url);
    },
  },
  {
    id: 'link.copy',
    label: message('Copy link'),
    icon: <CopyLineIcon size="sm" />,
    upstream: 'DocumentHolder.onCopyHyperlink',
    useCommandState: () => ({enabled: useHasLink()}),
    run: async context => {
      const link = activeLink(context);
      const value = link?.url || link?.location;
      if (!value) return;
      try {
        await navigator.clipboard.writeText(value);
        toast(message('Link copied'));
      } catch {
        toast.danger(message('The link could not be copied'));
      }
    },
  },
  {
    id: 'link.remove',
    label: message('Remove link'),
    icon: <DeleteIcon size="sm" />,
    edits: true,
    upstream: 'DocumentHolder.onDelHyperlink',
    useCommandState: () => ({enabled: useLinkEditable()}),
    run: context => host(context, 'cellLinkRemove'),
  },
];
