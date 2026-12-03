import {type MutableRefObject, useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {AnimatePresence, m} from 'framer-motion';
import clsx from 'clsx';
import {CopyLineIcon, DeleteIcon, ExternalLinkIcon, PencilLineIcon} from '@drime-docs/icons';
import {POPOVER_MOTION, useModifierNames} from '../../../ui';
import {message, Trans} from '../../../i18n';
import {useEngine} from '../../../engine/engine-context';
import {useCommandRunner} from '../../../commands/command-context';
import {FLOATING_PILL, PillCommand, PillDivider} from '../../../shell/floating-pill';
import {TOUCH_QUERY, useMediaQuery} from '../../../shell/responsive';
import {COMPOSER_CARD, CommentComposer} from '../../../comments/comment-composer';
import {besideAnchor, FLOATING_CARD, FLOATING_SURFACE, threadsOf, useFollowedFocus, useObservedHeight, useOutsidePress} from '../../../comments/overlay-parts';
import {CommentThread} from '../../../comments/comment-thread';
import {CursorLabels} from '../../../comments/cursor-labels';
import {CommentFocus, DocComment, useCanComment, useCommentFocus, useDocComments, useReviewHost} from '../../../comments/store';
import {
  type ActiveCell,
  COMPOSER_KEY,
  type CommentPoint,
  type ComposerRequest,
  useActiveCell,
  useCommentHover,
  useComposerRequest,
  useLinkHover,
  useReplyRequest,
} from './state';

const COMPOSER_WIDTH = 340;
const CARD_WIDTH = 320;
const EDGE = 8;
const ROW_HALF = 11;
const SHOW_DELAY = 400;
const HIDE_DELAY = 250;
const OVERLAY = '[data-sheets-review-overlay]';

function CellComposer({hostEl, request, drafts, onClose}: {hostEl: HTMLElement; request: ComposerRequest; drafts: MutableRefObject<Record<string, string>>; onClose: () => void}) {
  const engine = useEngine();
  const host = useReviewHost();
  const cardRef = useRef<HTMLDivElement>(null);
  const height = useObservedHeight(cardRef, 168);
  const key = `${request.sheet}:${request.cell}`;
  useOutsidePress(true, OVERLAY, onClose);

  const place = besideAnchor(hostEl, request.right ?? 0, request.x ?? 0, (request.y ?? 0) - 4, COMPOSER_WIDTH, height);

  return (
    <m.div
      {...POPOVER_MOTION}
      ref={cardRef}
      data-sheets-review-overlay
      data-sheets-comment-composer={request.cell}
      data-engine-focus="keep"
      className={clsx('absolute z-30', COMPOSER_CARD, FLOATING_SURFACE)}
      style={{left: place.left, top: place.top, width: COMPOSER_WIDTH}}
    >
      <CommentComposer
        variant="floating"
        autoFocus
        initialValue={drafts.current[key] ?? ''}
        placeholder={message('Comment or mention someone with @')}
        submitLabel={message('Comment')}
        onValueChange={value => {
          drafts.current[key] = value;
        }}
        onCancel={() => {
          onClose();
          engine.focus();
        }}
        onSubmit={text => {
          delete drafts.current[key];
          void host('reviewCommentAdd', {text});
          onClose();
          engine.focus();
        }}
      />
    </m.div>
  );
}

interface CardProps {
  hostEl: HTMLElement;
  point: CommentPoint;
  threads: DocComment[];
  kind: 'focus' | 'hover';
  canUse: boolean;
  replyTo?: string | null;
  onEnter?: () => void;
  onLeave?: () => void;
  onOpen?: (id: string) => void;
}

function ThreadCard({hostEl, point, threads, kind, canUse, replyTo, onEnter, onLeave, onOpen}: CardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const height = useObservedHeight(cardRef, 120);
  const place = besideAnchor(hostEl, point.x, point.leftX, point.y - ROW_HALF, CARD_WIDTH, height);
  const room = hostEl.clientHeight;
  return (
    <m.div
      {...POPOVER_MOTION}
      ref={cardRef}
      data-sheets-review-overlay
      data-sheets-comment-card={kind}
      className={clsx('docs-scrollbar absolute overflow-y-auto p-5', kind === 'focus' ? 'z-20' : 'z-[19]', FLOATING_CARD)}
      style={{left: place.left, top: place.top, width: CARD_WIDTH, maxHeight: Math.max(160, room - EDGE * 2)}}
      onPointerEnter={onEnter}
      onPointerLeave={onLeave}
    >
      {threads.map(comment => (
        <CommentThread
          key={`${comment.id}:${replyTo === comment.id ? 'reply' : ''}`}
          comment={comment}
          canUse={canUse}
          startReply={replyTo === comment.id}
          onSelect={onOpen ? () => onOpen(comment.id) : undefined}
        />
      ))}
    </m.div>
  );
}

function CommentCards({hostEl, composing}: {hostEl: HTMLElement; composing: boolean}) {
  const host = useReviewHost();
  const comments = useDocComments();
  const canComment = useCanComment();
  const shown = useCommentFocus();
  const focus = useFollowedFocus(shown);
  const hover = useCommentHover();
  const reply = useReplyRequest();
  const [dismissed, setDismissed] = useState<CommentFocus | null>(null);
  const [shownHover, setShownHover] = useState<CommentPoint | null>(null);
  const inside = useRef(false);
  const hideTimer = useRef<number>();

  const focusThreads = shown !== dismissed && focus.ids.length && focus.x !== undefined && focus.x >= 0 ? threadsOf(comments, focus.ids) : [];
  const focusOpen = focusThreads.length > 0 && !composing;
  useOutsidePress(focusOpen, OVERLAY, () => setDismissed(shown));

  const hoverShown = useRef(false);
  useEffect(() => {
    hoverShown.current = !!shownHover;
  }, [shownHover]);

  useEffect(() => {
    window.clearTimeout(hideTimer.current);
    if (hover?.ids.length) {
      const timer = window.setTimeout(() => setShownHover(hover), hoverShown.current ? 0 : SHOW_DELAY);
      return () => window.clearTimeout(timer);
    }
    hideTimer.current = window.setTimeout(() => {
      if (!inside.current) setShownHover(null);
    }, HIDE_DELAY);
    return () => window.clearTimeout(hideTimer.current);
  }, [hover]);

  const hoverThreads = shownHover && !composing ? threadsOf(comments, shownHover.ids.filter(id => !(focusOpen && focus.ids.includes(id)))) : [];
  const point = (value: CommentFocus): CommentPoint => ({ids: value.ids, x: value.x ?? 0, y: value.y ?? 0, leftX: value.leftX ?? value.x ?? 0});

  return (
    <>
      <AnimatePresence>
        {focusOpen && (
          <ThreadCard
            key="focus"
            hostEl={hostEl}
            kind="focus"
            point={point(focus)}
            threads={focusThreads}
            canUse={canComment}
            replyTo={reply && focus.ids.includes(reply.id) ? reply.id : null}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {hoverThreads.length > 0 && shownHover && (
          <ThreadCard
            key="hover"
            hostEl={hostEl}
            kind="hover"
            point={shownHover}
            threads={hoverThreads}
            canUse={false}
            onEnter={() => {
              inside.current = true;
              window.clearTimeout(hideTimer.current);
            }}
            onLeave={() => {
              inside.current = false;
              hideTimer.current = window.setTimeout(() => setShownHover(null), HIDE_DELAY);
            }}
            onOpen={id => {
              inside.current = false;
              setShownHover(null);
              void host('reviewCommentShow', {id});
            }}
          />
        )}
      </AnimatePresence>
    </>
  );
}

function linkText(link: NonNullable<ActiveCell['link']>) {
  return link.tooltip || link.url || link.location;
}

function ActiveLinkCard({hostEl, cell}: {hostEl: HTMLElement; cell: ActiveCell}) {
  const ref = useRef<HTMLDivElement>(null);
  const run = useCommandRunner();
  const link = cell.link!;
  const width = ref.current?.offsetWidth ?? 280;
  const left = Math.max(EDGE, Math.min(cell.x ?? 0, hostEl.clientWidth - width - EDGE));
  const below = (cell.bottom ?? 0) + 6;
  const top = below + 48 <= hostEl.clientHeight ? below : Math.max(EDGE, (cell.y ?? 0) - 48);
  return (
    <m.div
      {...POPOVER_MOTION}
      ref={ref}
      data-sheets-review-overlay
      data-sheets-link-card
      className={clsx('absolute z-[18]', FLOATING_PILL)}
      style={{left, top}}
      onMouseDown={event => event.preventDefault()}
    >
      <button type="button" className="max-w-[240px] truncate rounded-lg px-8 text-left text-sm text-muted hover:text-main" onClick={() => run('link.open')}>
        {linkText(link)}
      </button>
      <PillDivider />
      <PillCommand id="link.open" icon={<ExternalLinkIcon size="sm" />} />
      <PillCommand id="link.edit" icon={<PencilLineIcon size="sm" />} />
      <PillCommand id="link.copy" icon={<CopyLineIcon size="sm" />} />
      <PillCommand id="link.remove" icon={<DeleteIcon size="sm" />} />
    </m.div>
  );
}

function LinkTip({hostEl}: {hostEl: HTMLElement}) {
  const tip = useLinkHover();
  const modifiers = useModifierNames();
  const touch = useMediaQuery(TOUCH_QUERY);
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{left: number; top: number} | null>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!tip || !element) return setPosition(null);
    let left = tip.x + 6;
    let top = tip.y - 14 - element.offsetHeight;
    if (left + element.offsetWidth > hostEl.clientWidth - EDGE) left = hostEl.clientWidth - element.offsetWidth - EDGE;
    if (top < EDGE) top = tip.y + 20;
    setPosition({left, top});
  }, [tip, hostEl]);

  if (!tip) return null;
  const text = tip.tooltip || (tip.type === 'range' ? tip.location : tip.url);
  return (
    <div
      ref={ref}
      role="tooltip"
      data-sheets-link-tip
      className="docs-tooltip pointer-events-none absolute z-[25] max-w-[320px] rounded-[10px] px-10 py-5 text-xs font-medium leading-[18px] shadow-lg"
      style={{left: position?.left ?? 0, top: position?.top ?? 0, visibility: position ? undefined : 'hidden'}}
    >
      <div className="whitespace-pre-wrap break-words">{text.length > 256 ? `${text.slice(0, 256)}…` : text}</div>
      <div className="opacity-70">
        {tip.fromShape ? (
          <Trans message=":key + click to open the link" values={{key: modifiers.mod}} />
        ) : touch ? (
          <Trans message="Tap again to open the link" />
        ) : (
          <Trans message="Click to open the link" />
        )}
      </div>
    </div>
  );
}

export function OverlayCards({hostEl}: {hostEl: HTMLElement}) {
  const engine = useEngine();
  const request = useComposerRequest();
  const active = useActiveCell();
  const focus = useCommentFocus();
  const drafts = useRef<Record<string, string>>({});
  // On touch the link card would cover the next cells; a second tap opens the link instead.
  const touch = useMediaQuery(TOUCH_QUERY);

  const close = useCallback(() => engine.store.set(COMPOSER_KEY, null), [engine]);
  const composing = !!request;
  const showLink = !touch && !!active?.link && !active.editing && !composing && !focus.ids.length && active.x !== undefined;

  return (
    <>
      <AnimatePresence>{request && <CellComposer key={`${request.sheet}:${request.cell}:${request.at}`} hostEl={hostEl} request={request} drafts={drafts} onClose={close} />}</AnimatePresence>
      <CommentCards hostEl={hostEl} composing={composing} />
      <AnimatePresence>{showLink && active && <ActiveLinkCard key={`${active.sheet}:${active.cell}`} hostEl={hostEl} cell={active} />}</AnimatePresence>
      <LinkTip hostEl={hostEl} />
      <CursorLabels hostEl={hostEl} />
    </>
  );
}
