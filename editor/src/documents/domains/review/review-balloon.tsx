import {useEffect, useLayoutEffect, useState} from 'react';
import {m} from 'framer-motion';
import clsx from 'clsx';
import {Avatar, POPOVER_MOTION, Tooltip} from '../../../ui';
import {FormattedRelativeTime, message, Trans, useTrans} from '../../../i18n';
import {CheckIcon, CloseIcon} from '@drime-docs/icons';
import {useEngine} from '../../../engine/engine-context';
import {CommentThread, useAuthorAvatar} from '../../../comments/comment-thread';
import {ChangeText} from './change-text';
import {FLOATING_CARD} from '../../../comments/overlay-parts';
import {EDGE} from './review-overlays';
import {
  avatarIdentity,
  DISPLAY_MODE,
  type TrackedChange,
  useCommentFocus,
  useCommentsPanelOpen,
  useDocComments,
  useReviewHost,
  useReviewState,
  useTrackedChanges,
  useUserName,
} from './review-store';

const BALLOON_WIDTH = 300;
const BALLOON_MIN_WIDTH = 240;
const PAGE_GAP = 8;

function ChangeRow({change, canAct}: {change: TrackedChange; canAct: boolean}) {
  const host = useReviewHost();
  const avatar = useAuthorAvatar(change.userId);
  const lockedBy = useUserName(change.lockUserId);
  const {trans} = useTrans();
  const showButtons = canAct && change.editable && !change.locked;
  return (
    <div data-docs-change={change.kind} className="flex gap-10 p-8">
      <Avatar size="sm" src={avatar} fallback="initials" {...avatarIdentity(change.userName)} className="flex-shrink-0" />
      <div className="min-w-0 flex-auto">
        <div className="flex items-center gap-6">
          <span className="min-w-0 truncate text-sm font-medium">{change.userName}</span>
          <span className="flex-shrink-0 text-xs text-muted">
            <FormattedRelativeTime date={new Date(change.date)} />
          </span>
        </div>
        <ChangeText change={change} />
        {change.locked && <p className="mt-2 text-xs text-muted">{lockedBy}</p>}
        {(showButtons || change.goto) && (
          <div className="mt-6 flex items-center gap-2">
            {change.goto && (
              <button type="button" className="h-30 rounded-lg px-8 text-sm hover:bg-hover" onClick={() => void host('reviewChangeAct', {index: change.index, action: 'goto'})}>
                <Trans message="Go to" />
              </button>
            )}
            {showButtons && (
              <>
                <Tooltip label={<Trans message="Accept" />} placement="bottom" delay={150}>
                  <button type="button" aria-label={trans(message('Accept'))} data-docs-change-accept className="flex h-30 w-30 items-center justify-center rounded-lg hover:bg-hover" onClick={() => void host('reviewChangeAct', {index: change.index, action: 'accept'})}>
                    <CheckIcon size="sm" />
                  </button>
                </Tooltip>
                <Tooltip label={<Trans message="Reject" />} placement="bottom" delay={150}>
                  <button type="button" aria-label={trans(message('Reject'))} data-docs-change-reject className="flex h-30 w-30 items-center justify-center rounded-lg hover:bg-hover" onClick={() => void host('reviewChangeAct', {index: change.index, action: 'reject'})}>
                    <CloseIcon size="sm" />
                  </button>
                </Tooltip>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

interface Position {
  x: number;
  y: number;
}

function useFollowedPosition(eventName: string, base: Position | null): Position | null {
  const {store} = useEngine();
  const [position, setPosition] = useState(base);
  const x = base?.x;
  const y = base?.y;
  useLayoutEffect(() => setPosition(x === undefined || y === undefined ? null : {x, y}), [x, y]);
  useEffect(() => store.subscribe(eventName, () => setPosition((store.get(eventName)?.[0] as Position) ?? null)), [store, eventName]);
  return position;
}

function besidePage(hostEl: HTMLElement, pageRight: number) {
  const left = Math.round(pageRight) + PAGE_GAP;
  const room = hostEl.clientWidth - left - EDGE;
  return room >= BALLOON_MIN_WIDTH ? {left, width: Math.min(BALLOON_WIDTH, room)} : null;
}

export function ReviewBalloon({hostEl}: {hostEl: HTMLElement}) {
  const state = useReviewState();
  const panelOpen = useCommentsPanelOpen();
  const focus = useCommentFocus();
  const comments = useDocComments();
  const changes = useTrackedChanges();
  const host = useReviewHost();

  const shownChanges = changes.isShow && state.displayMode !== DISPLAY_MODE.simple ? changes.changes : [];
  const shownComments = panelOpen ? [] : focus.ids.map(id => comments.find(comment => comment.id === id)).filter((comment): comment is NonNullable<typeof comment> => !!comment);
  const hint = focus.hint && shownChanges.length === 0;

  const changePosition = useFollowedPosition('docs:review:changes-position', shownChanges.length ? {x: changes.x, y: changes.y} : null);
  const commentPosition = useFollowedPosition('docs:review:comment-position', focus.ids.length ? {x: focus.x ?? 0, y: focus.y ?? 0} : null);
  const position = shownChanges.length ? changePosition : commentPosition;
  const placement = position ? besidePage(hostEl, position.x) : null;

  if ((!shownChanges.length && !shownComments.length) || !position || !placement) return null;
  const height = hostEl.clientHeight;
  if (position.y < 0 || position.y > height) return null;

  return (
    <m.div
      {...POPOVER_MOTION}
      data-docs-review-overlay
      data-docs-balloon
      className={clsx('docs-scrollbar absolute z-20 overflow-y-auto p-5', FLOATING_CARD, hint && 'pointer-events-none')}
      style={{left: placement.left, top: Math.min(position.y, height - 96), width: placement.width, maxHeight: Math.max(160, height - position.y - EDGE)}}
    >
      {shownChanges.map(change => (
        <ChangeRow key={change.index} change={change} canAct={state.canAcceptReject} />
      ))}
      {shownComments.map(comment => (
        <CommentThread key={comment.id} comment={comment} canUse={state.canUseComments && !hint} onSelect={comment.quote !== null && !hint ? () => void host('reviewCommentGoTo', {id: comment.id}) : undefined} />
      ))}
    </m.div>
  );
}
