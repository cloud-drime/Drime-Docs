import {CommentAddIcon, CommentsIcon, TickSquareIcon} from '@drime-docs/icons';
import {message} from '../../../i18n';
import type {CommandContext, OfficeCommand} from '../../../commands/command';
import {useCanComment, useCommentsPanelOpen} from '../../../comments/store';
import {COMPOSER_KEY, type CommentDisplay, DISPLAY_KEY, NO_DISPLAY, type SlideAnchor, useCommentDisplay} from './state';

async function addComment(context: CommandContext) {
  const anchor = await context.engine.client.host<SlideAnchor>('slideCommentAnchor');
  if (!anchor?.canComment) return;
  context.engine.store.set(COMPOSER_KEY, {...anchor, at: Date.now()});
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
    id: 'review.resolved-comments',
    label: message('Show resolved comments'),
    icon: <TickSquareIcon size="sm" />,
    upstream: 'Main.applySettings.resolvedcomment',
    useCommandState: () => ({checked: useCommentDisplay().resolved}),
    run: ({engine}) => {
      const display = (engine.store.get(DISPLAY_KEY)?.[0] as CommentDisplay | undefined) ?? NO_DISPLAY;
      return engine.client.host('slideCommentDisplay', {resolved: !display.resolved});
    },
  },
];
