import clsx from 'clsx';
import {ChatBubblesIcon, CheckIcon, ChevronLeftIcon, ChevronRightIcon, CloseIcon, CommentAddIcon, CommentsIcon, CompareIcon, DeleteIcon, DocumentIcon, EditSquareIcon, MergeDownIcon, PlusIcon, ReviewIcon, SettingsIcon, TickSquareIcon, TwoUsersIcon, UserIcon} from '@drime-docs/icons';
import {MENU_ROW_RADIUS, Switch} from '../../../ui';
import {message, MessageDescriptor, Trans} from '../../../i18n';
import {cmd, CommandContext, MenuNode, OfficeCommand, sep} from '../../../commands/command';
import {useCommand} from '../../../commands/command-context';
import {lazyModule} from '../../../shell/deferred';
import {CommentAnchor, CommentFocus, DISPLAY_MODE, DocComment, ReviewState, useChatAvailable, useCommentAnchor, useCommentsPanelOpen, useReviewState, useReviewUsers} from './review-store';

export const reviewDialogs = lazyModule(() => import('./review-dialogs'));

function hostRun(command: string, ...args: unknown[]) {
  return ({engine}: CommandContext) => engine.client.host(command, ...args);
}

const useCanReview = () => useReviewState().canAcceptReject;

function useCanTrack() {
  const state = useReviewState();
  return state.capabilities.canReview && !state.protection.isReviewOnly && !state.disconnected && state.mode !== 'view';
}

function stateOf(context: CommandContext): ReviewState | undefined {
  return context.engine.store.get('docs:review:state')?.[0] as ReviewState | undefined;
}

function stepComment(context: CommandContext, direction: 1 | -1) {
  const {store, client} = context.engine;
  const all = (store.get('docs:review:comments')?.[0] as DocComment[] | undefined) ?? [];
  const anchored = all.filter(comment => comment.quote !== null && !comment.solved).sort((a, b) => a.position - b.position);
  if (!anchored.length) return;
  const focus = store.get('docs:review:comment-focus')?.[0] as CommentFocus | undefined;
  const current = anchored.findIndex(comment => focus?.ids.includes(comment.id));
  const next = current < 0 ? (direction > 0 ? 0 : anchored.length - 1) : (current + direction + anchored.length) % anchored.length;
  return client.host('reviewCommentGoTo', {id: anchored[next].id});
}

async function setTrack(context: CommandContext, on: boolean, global: boolean) {
  if (on && global) {
    const {confirmTrackForEveryone} = await reviewDialogs();
    if (!(await confirmTrackForEveryone(context.engine))) return;
  }
  await context.engine.client.host('reviewSetTrack', {state: on, global});
}

function useTrackChecked(on: boolean, global: boolean) {
  const state = useReviewState();
  return state.track === on && state.trackGlobal === global;
}

function trackCommand(id: string, label: ReturnType<typeof message>, on: boolean, global: boolean): OfficeCommand {
  return {
    id,
    label,
    upstream: 'ReviewChanges.onTurnPreview',
    useCommandState: () => ({enabled: useCanTrack(), checked: useTrackChecked(on, global)}),
    run: context => setTrack(context, on, global),
  };
}

function displayCommand(id: string, label: ReturnType<typeof message>, mode: number, icon: JSX.Element): OfficeCommand {
  return {
    id,
    label,
    icon,
    upstream: 'ReviewChanges.onReviewViewClick',
    useCommandState: () => {
      const state = useReviewState();
      return {enabled: state.ready && !state.disconnected, checked: state.displayMode === mode};
    },
    run: hostRun('reviewSetDisplayMode', mode),
  };
}

function bulkCommand(id: string, label: ReturnType<typeof message>, action: 'reviewCommentsResolveAll' | 'reviewCommentsRemoveAll', scope: 'current' | 'my' | 'all', icon: JSX.Element): OfficeCommand {
  return {
    id,
    label,
    icon,
    upstream: action === 'reviewCommentsResolveAll' ? 'Comments.onResolveComments' : 'Comments.onRemoveComments',
    useCommandState: () => ({enabled: useReviewState().canUseComments}),
    run: hostRun(action, {scope}),
  };
}

function useCompareEnabled() {
  const state = useReviewState();
  const {users} = useReviewUsers();
  const editors = users.filter(user => !user.view).length;
  const {isReadOnly, isFormsOnly, isCommentsOnly, isReviewOnly} = state.protection;
  return state.capabilities.isEdit && state.mode !== 'view' && editors <= 1 && !isReadOnly && !isFormsOnly && !isCommentsOnly && !isReviewOnly && !state.disconnected;
}

export const REVIEW_COMMANDS: OfficeCommand[] = [
  {
    id: 'review.add-comment',
    label: message('Add comment'),
    icon: <CommentAddIcon size="sm" />,
    shortcut: {key: 'M', mod: true, alt: true},
    upstream: 'Comments.onAppAddComment',
    useCommandState: () => {
      const {canUseComments} = useReviewState();
      const {canComment} = useCommentAnchor();
      return {enabled: canUseComments && canComment};
    },
    run: context => {
      const anchor = context.engine.store.get('docs:review:anchor')?.[0] as CommentAnchor | undefined;
      if (stateOf(context)?.canUseComments && anchor?.canComment) context.engine.store.set('docs:review:composer', Date.now());
    },
  },
  {
    id: 'review.add-comment-document',
    label: message('Add comment to document'),
    icon: <PlusIcon size="sm" />,
    upstream: 'Comments.onClickAddDocumentComment',
    useCommandState: () => ({enabled: useReviewState().canUseComments}),
    run: ({engine, open}) => {
      engine.store.set('docs:review:document-composer', Date.now());
      if (!engine.store.get('docs:review:comments-panel')?.[0]) open('panel:comments');
    },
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
    id: 'review.comment-next',
    label: message('Next comment'),
    icon: <ChevronRightIcon size="sm" />,
    useCommandState: () => ({enabled: useReviewState().ready}),
    run: context => stepComment(context, 1),
  },
  {
    id: 'review.comment-previous',
    label: message('Previous comment'),
    icon: <ChevronLeftIcon size="sm" />,
    useCommandState: () => ({enabled: useReviewState().ready}),
    run: context => stepComment(context, -1),
  },
  bulkCommand('review.resolve-current', message('Resolve current comments'), 'reviewCommentsResolveAll', 'current', <TickSquareIcon size="sm" />),
  bulkCommand('review.resolve-mine', message('Resolve my comments'), 'reviewCommentsResolveAll', 'my', <UserIcon size="sm" />),
  bulkCommand('review.resolve-all', message('Resolve all comments'), 'reviewCommentsResolveAll', 'all', <TwoUsersIcon size="sm" />),
  bulkCommand('review.remove-current', message('Remove current comments'), 'reviewCommentsRemoveAll', 'current', <DeleteIcon size="sm" />),
  bulkCommand('review.remove-mine', message('Remove my comments'), 'reviewCommentsRemoveAll', 'my', <UserIcon size="sm" />),
  bulkCommand('review.remove-all', message('Remove all comments'), 'reviewCommentsRemoveAll', 'all', <TwoUsersIcon size="sm" />),

  {
    id: 'review.track',
    label: message('Track changes'),
    icon: <ReviewIcon size="sm" />,
    upstream: 'ReviewChanges.onTurnPreview',
    useCommandState: () => ({enabled: useCanTrack(), checked: useReviewState().track}),
    run: context => {
      const state = stateOf(context);
      if (state) return setTrack(context, !state.track, state.trackGlobal);
    },
  },
  trackCommand('review.track-on-me', message('On for me'), true, false),
  trackCommand('review.track-off-me', message('Off for me'), false, false),
  trackCommand('review.track-on-everyone', message('On for me and everyone'), true, true),
  trackCommand('review.track-off-everyone', message('Off for me and everyone'), false, true),
  {
    id: 'review.track-me',
    label: message('Track changes for myself'),
    icon: <UserIcon size="sm" />,
    upstream: 'ReviewChanges.onTurnPreview',
    useCommandState: () => ({enabled: useCanTrack(), checked: useReviewState().track}),
    run: context => {
      const state = stateOf(context);
      if (state) return setTrack(context, !state.track, false);
    },
  },
  {
    id: 'review.track-everyone',
    label: message('Track changes for everyone'),
    icon: <TwoUsersIcon size="sm" />,
    upstream: 'ReviewChanges.onTurnPreview',
    useCommandState: () => ({enabled: useCanTrack(), checked: useReviewState().trackForEveryone}),
    run: context => {
      const state = stateOf(context);
      if (state) return setTrack(context, !state.trackForEveryone, true);
    },
  },

  displayCommand('review.display-markup', message('Edits and comments'), DISPLAY_MODE.markup, <ReviewIcon size="sm" />),
  displayCommand('review.display-simple', message('Edits only'), DISPLAY_MODE.simple, <EditSquareIcon size="sm" />),
  displayCommand('review.display-final', message('Document with accepted edits'), DISPLAY_MODE.final, <TickSquareIcon size="sm" />),
  displayCommand('review.display-original', message('Document before edits'), DISPLAY_MODE.original, <DocumentIcon size="sm" />),

  {
    id: 'review.previous-change',
    label: message('Previous change'),
    icon: <ChevronLeftIcon size="sm" />,
    upstream: 'ReviewChanges.onBtnPreviewClick',
    useCommandState: () => ({enabled: useReviewState().ready}),
    run: ({call}) => call('asc_GetPrevRevisionsChange'),
  },
  {
    id: 'review.next-change',
    label: message('Next change'),
    icon: <ChevronRightIcon size="sm" />,
    upstream: 'ReviewChanges.onBtnPreviewClick',
    useCommandState: () => ({enabled: useReviewState().ready}),
    run: ({call}) => call('asc_GetNextRevisionsChange'),
  },
  {
    id: 'review.accept-current',
    label: message('Accept current change'),
    icon: <CheckIcon size="sm" />,
    upstream: 'ReviewChanges.onAcceptClick',
    useCommandState: () => ({enabled: useCanReview()}),
    run: hostRun('reviewAcceptCurrent'),
  },
  {
    id: 'review.accept-all',
    label: message('Accept all changes'),
    icon: <TickSquareIcon size="sm" />,
    upstream: 'ReviewChanges.onAcceptClick',
    useCommandState: () => ({enabled: useCanReview()}),
    run: ({call}) => call('asc_AcceptAllChanges'),
  },
  {
    id: 'review.reject-current',
    label: message('Reject current change'),
    icon: <CloseIcon size="sm" />,
    upstream: 'ReviewChanges.onRejectClick',
    useCommandState: () => ({enabled: useCanReview()}),
    run: hostRun('reviewRejectCurrent'),
  },
  {
    id: 'review.reject-all',
    label: message('Reject all changes'),
    icon: <DeleteIcon size="sm" />,
    upstream: 'ReviewChanges.onRejectClick',
    useCommandState: () => ({enabled: useCanReview()}),
    run: ({call}) => call('asc_RejectAllChanges'),
  },
  {
    id: 'review.accept-selection',
    label: message('Accept'),
    icon: <CheckIcon size="sm" />,
    upstream: 'DocumentHolder.onAcceptRejectChange',
    useCommandState: () => ({enabled: useCanReview()}),
    run: ({call}) => call('asc_AcceptChanges'),
  },
  {
    id: 'review.reject-selection',
    label: message('Reject'),
    icon: <CloseIcon size="sm" />,
    upstream: 'DocumentHolder.onAcceptRejectChange',
    useCommandState: () => ({enabled: useCanReview()}),
    run: ({call}) => call('asc_RejectChanges'),
  },

  {
    id: 'review.compare',
    label: message('Compare with a document…'),
    icon: <CompareIcon size="sm" />,
    upstream: 'ReviewChanges.onCompareClick',
    useCommandState: () => ({enabled: useCompareEnabled()}),
    run: async context => (await reviewDialogs()).pickAndCompare(context, 'compare'),
  },
  {
    id: 'review.combine',
    label: message('Combine with a document…'),
    icon: <MergeDownIcon size="sm" />,
    upstream: 'ReviewChanges.onCombineClick',
    useCommandState: () => ({enabled: useCompareEnabled()}),
    run: async context => (await reviewDialogs()).pickAndCompare(context, 'combine'),
  },
  {
    id: 'review.compare-settings',
    label: message('Comparison settings'),
    icon: <SettingsIcon size="sm" />,
    upstream: 'ReviewChanges.onCompareSettings',
    run: async ({engine}) => (await reviewDialogs()).openCompareSettings(engine),
  },

  {
    id: 'review.panel',
    label: message('Review changes'),
    icon: <ReviewIcon size="sm" />,
    run: ({open}) => open('panel:review'),
  },
  {
    id: 'review.chat-panel',
    label: message('Chat with people in this file'),
    icon: <ChatBubblesIcon size="sm" />,
    shortcut: {key: 'Q', alt: true},
    upstream: 'LeftMenu.onShortcut.chat',
    useCommandState: () => ({enabled: useChatAvailable()}),
    run: ({open}) => open('panel:chat'),
  },
];

const MENU_ROW = clsx('flex h-40 w-full items-center text-sm text-main outline-none whitespace-nowrap', MENU_ROW_RADIUS);

function SwitchRow({id, close, closeWhenTurningOn}: {id: string; close: () => void; closeWhenTurningOn?: boolean}) {
  const {command, enabled, checked, label, run} = useCommand(id);
  const toggle = () => {
    if (!enabled) return;
    if (closeWhenTurningOn && checked !== true) close();
    run();
  };
  return (
    <div
      role="menuitem"
      tabIndex={-1}
      aria-disabled={!enabled || undefined}
      data-command={id}
      className={clsx(
        MENU_ROW,
        enabled ? 'hover:bg-hover focus-visible:bg-hover' : 'opacity-40',
        '[&_.docs-switch]:h-40 [&_.docs-switch]:w-full [&_.docs-switch]:flex-row-reverse [&_.docs-switch]:justify-between [&_.docs-switch]:pl-10 [&_.docs-switch]:pr-14',
      )}
      onKeyDown={event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          toggle();
        }
      }}
    >
      <Switch className="w-full" size="xs" tabIndex={-1} checked={checked === true} disabled={!enabled} onChange={toggle}>
        <span className="flex min-w-0 items-center gap-12 text-sm text-main">
          <span className="flex h-20 w-20 flex-shrink-0 items-center justify-center">{command.icon}</span>
          <span className="min-w-0 truncate">
            <Trans {...label} />
          </span>
        </span>
      </Switch>
    </div>
  );
}

function TrackEveryoneRow({close}: {close: () => void}) {
  const {capabilities} = useReviewState();
  if (!capabilities.canReview) return null;
  return <SwitchRow id="review.track-everyone" close={close} closeWhenTurningOn />;
}

function MenuHeading({label}: {label: MessageDescriptor}) {
  return (
    <div role="presentation" className="pb-4 pl-[42px] pr-10 pt-6 text-xs font-medium text-muted">
      <Trans {...label} />
    </div>
  );
}

export const REVIEW_MENU: MenuNode[] = [
  {type: 'custom', id: 'review.track-me-row', render: close => <SwitchRow id="review.track-me" close={close} />},
  {type: 'custom', id: 'review.track-everyone-row', render: close => <TrackEveryoneRow close={close} />},
  sep,
  {type: 'custom', id: 'review.show-heading', render: () => <MenuHeading label={message('Show')} />},
  cmd('review.display-markup'),
  cmd('review.display-simple'),
  cmd('review.display-final'),
  cmd('review.display-original'),
  sep,
  {
    type: 'submenu',
    id: 'review.comments-menu',
    label: message('Comments'),
    icon: <CommentsIcon size="sm" />,
    items: [
      cmd('review.add-comment'),
      cmd('review.add-comment-document'),
      cmd('review.comments-panel', {label: message('Show comments')}),
      sep,
      cmd('review.comment-previous'),
      cmd('review.comment-next'),
      sep,
      {
        type: 'submenu',
        id: 'review.resolve-menu',
        label: message('Resolve comments'),
        icon: <TickSquareIcon size="sm" />,
        items: [cmd('review.resolve-current'), cmd('review.resolve-mine'), cmd('review.resolve-all')],
      },
      {
        type: 'submenu',
        id: 'review.remove-menu',
        label: message('Remove comments'),
        icon: <DeleteIcon size="sm" />,
        items: [cmd('review.remove-current'), cmd('review.remove-mine'), cmd('review.remove-all')],
      },
    ],
  },
  {
    type: 'submenu',
    id: 'review.changes-menu',
    label: message('Changes'),
    icon: <ReviewIcon size="sm" />,
    items: [
      cmd('review.previous-change'),
      cmd('review.next-change'),
      sep,
      cmd('review.accept-current'),
      cmd('review.reject-current'),
      sep,
      cmd('review.accept-all'),
      cmd('review.reject-all'),
      sep,
      cmd('review.panel'),
    ],
  },
  {
    type: 'submenu',
    id: 'review.compare-menu',
    label: message('Compare and combine'),
    icon: <CompareIcon size="sm" />,
    items: [cmd('review.compare'), cmd('review.combine'), sep, cmd('review.compare-settings')],
  },
  cmd('file.protect-document'),
];
