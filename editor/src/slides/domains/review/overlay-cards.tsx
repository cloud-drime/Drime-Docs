import {type MutableRefObject, useCallback, useEffect, useRef, useState} from 'react';
import {AnimatePresence, m} from 'framer-motion';
import clsx from 'clsx';
import {POPOVER_MOTION} from '../../../ui';
import {message} from '../../../i18n';
import {useEngine} from '../../../engine/engine-context';
import {AnchorChip, COMPOSER_CARD, CommentComposer} from '../../../comments/comment-composer';
import {besideAnchor, FLOATING_CARD, FLOATING_SURFACE, threadsOf, useFollowedFocus, useObservedHeight, useOutsidePress} from '../../../comments/overlay-parts';
import {CommentThread} from '../../../comments/comment-thread';
import {CursorLabels} from '../../../comments/cursor-labels';
import {type CommentFocus, type DocComment, useCanComment, useCommentFocus, useDocComments, useReviewHost} from '../../../comments/store';
import {COMPOSER_KEY, type ComposerRequest, useComposerRequest} from './state';
import {SlideNumber, useObjectLabel} from './place';

const COMPOSER_WIDTH = 340;
const CARD_WIDTH = 320;
const EDGE = 8;
const MARKER_HALF = 10;
const OVERLAY = '[data-slides-review-overlay]';

function useEnginePointer(active: boolean, onPress: () => void) {
  const {store} = useEngine();
  const latest = useRef(onPress);
  latest.current = onPress;
  useEffect(() => (active ? store.subscribe('slide:pointer-down', () => latest.current()) : undefined), [store, active]);
}

function SlideComposer({hostEl, request, drafts, onClose}: {hostEl: HTMLElement; request: ComposerRequest; drafts: MutableRefObject<Record<string, string>>; onClose: () => void}) {
  const engine = useEngine();
  const host = useReviewHost();
  const label = useObjectLabel();
  const cardRef = useRef<HTMLDivElement>(null);
  const height = useObservedHeight(cardRef, 168);
  const key = `${request.slide}:${request.object ? label(request.object) : ''}`;
  useOutsidePress(true, OVERLAY, onClose);
  useEnginePointer(true, onClose);

  const x = request.x ?? EDGE;
  const place = besideAnchor(hostEl, x, request.leftX ?? x, (request.y ?? EDGE) - MARKER_HALF, COMPOSER_WIDTH, height);

  return (
    <m.div
      {...POPOVER_MOTION}
      ref={cardRef}
      data-slides-review-overlay
      data-slides-comment-composer={request.slide}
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
        context={
          <AnchorChip>
            <SlideNumber slide={request.slide} />
            {request.object && ` · ${label(request.object)}`}
          </AnchorChip>
        }
        onValueChange={value => {
          drafts.current[key] = value;
        }}
        onCancel={() => {
          onClose();
          engine.focus();
        }}
        onSubmit={text => {
          delete drafts.current[key];
          void host('reviewCommentAdd', {text, slide: request.slide});
          onClose();
          engine.focus();
        }}
      />
    </m.div>
  );
}

function ThreadCard({hostEl, focus, threads, canUse}: {hostEl: HTMLElement; focus: CommentFocus; threads: DocComment[]; canUse: boolean}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const height = useObservedHeight(cardRef, 120);
  const x = focus.x ?? 0;
  const place = besideAnchor(hostEl, x, focus.leftX ?? x, (focus.y ?? 0) - MARKER_HALF, CARD_WIDTH, height);
  return (
    <m.div
      {...POPOVER_MOTION}
      ref={cardRef}
      data-slides-review-overlay
      data-slides-comment-card
      className={clsx('docs-scrollbar absolute z-20 overflow-y-auto p-5', FLOATING_CARD)}
      style={{left: place.left, top: place.top, width: CARD_WIDTH, maxHeight: Math.max(160, hostEl.clientHeight - EDGE * 2)}}
    >
      {threads.map(comment => (
        <CommentThread key={comment.id} comment={comment} canUse={canUse} />
      ))}
    </m.div>
  );
}

function FocusedThreads({hostEl, composing}: {hostEl: HTMLElement; composing: boolean}) {
  const comments = useDocComments();
  const canComment = useCanComment();
  const shown = useCommentFocus();
  const focus = useFollowedFocus(shown);
  const [dismissed, setDismissed] = useState<CommentFocus | null>(null);

  const threads = shown !== dismissed && focus.ids.length && focus.x !== undefined && focus.x >= 0 ? threadsOf(comments, focus.ids) : [];
  const open = threads.length > 0 && !composing;
  useOutsidePress(open, OVERLAY, () => setDismissed(shown));

  return <AnimatePresence>{open && <ThreadCard key="focus" hostEl={hostEl} focus={focus} threads={threads} canUse={canComment} />}</AnimatePresence>;
}

export function OverlayCards({hostEl}: {hostEl: HTMLElement}) {
  const engine = useEngine();
  const request = useComposerRequest();
  const drafts = useRef<Record<string, string>>({});
  const close = useCallback(() => engine.store.set(COMPOSER_KEY, null), [engine]);

  return (
    <>
      <AnimatePresence>{request && <SlideComposer key={`${request.slide}:${request.at}`} hostEl={hostEl} request={request} drafts={drafts} onClose={close} />}</AnimatePresence>
      <FocusedThreads hostEl={hostEl} composing={!!request} />
      <CursorLabels hostEl={hostEl} />
    </>
  );
}
