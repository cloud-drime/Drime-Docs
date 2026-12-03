import {type MutableRefObject, useCallback, useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence, m} from 'framer-motion';
import clsx from 'clsx';
import {POPOVER_MOTION, Tooltip} from '../../../ui';
import {message, Trans, useTrans} from '../../../i18n';
import {CommentAddIcon} from '@drime-docs/icons';
import {useEngine} from '../../../engine/engine-context';
import {lazyComponent} from '../../../shell/deferred';
import {CursorLabels} from '../../../comments/cursor-labels';
import {COMPOSER_CARD, CommentComposer} from '../../../comments/comment-composer';
import {FLOATING_SURFACE, useObservedHeight, useOutsidePress} from '../../../comments/overlay-parts';
import {useCommentAnchor, useComposerRequest, useReviewHost} from './review-store';

export const EDGE = 8;
const COMPOSER_WIDTH = 360;

function MarginAffordance({onAdd}: {onAdd: () => void}) {
  const {trans} = useTrans();
  const anchor = useCommentAnchor();
  if (!anchor.visible) return null;
  return (
    <Tooltip label={<Trans message="Add comment" />} placement="bottom" delay={150}>
      <button
        type="button"
        data-docs-review-overlay
        data-docs-margin-comment
        aria-label={trans(message('Add comment'))}
        className="docs-press absolute z-10 flex h-28 w-28 items-center justify-center rounded-lg text-main hover:bg-hover"
        style={{left: anchor.marginX, top: anchor.y}}
        onMouseDown={event => event.preventDefault()}
        onClick={onAdd}
      >
        <CommentAddIcon size="sm" />
      </button>
    </Tooltip>
  );
}

function InlineComposer({hostEl, draft, onClose}: {hostEl: HTMLElement; draft: MutableRefObject<string>; onClose: () => void}) {
  const engine = useEngine();
  const host = useReviewHost();
  const anchor = useCommentAnchor();
  const cardRef = useRef<HTMLDivElement>(null);
  const height = useObservedHeight(cardRef, 196);
  useOutsidePress(true, '[data-docs-review-overlay]', onClose);

  const area = hostEl.clientWidth;
  const room = hostEl.clientHeight;
  const left = Math.max(EDGE, Math.min(anchor.x ?? EDGE, area - COMPOSER_WIDTH - EDGE));
  const below = (anchor.bottom ?? 0) + 8;
  const top = below + height <= room - EDGE ? below : Math.max(EDGE, (anchor.y ?? 0) - height - 8);

  return (
    <m.div
      {...POPOVER_MOTION}
      ref={cardRef}
      data-docs-review-overlay
      data-docs-inline-composer
      data-engine-focus="keep"
      className={clsx('absolute z-30', COMPOSER_CARD, FLOATING_SURFACE)}
      style={{left, top, width: COMPOSER_WIDTH}}
    >
      <CommentComposer
        variant="floating"
        autoFocus
        initialValue={draft.current}
        submitLabel={message('Comment')}
        onValueChange={value => {
          draft.current = value;
        }}
        onCancel={onClose}
        onSubmit={text => {
          draft.current = '';
          void host('reviewCommentAdd', {text});
          onClose();
          engine.focus();
        }}
      />
    </m.div>
  );
}

export const ReviewBalloon = lazyComponent(() => import('./review-balloon').then(module => module.ReviewBalloon));

export function ReviewOverlays() {
  const engine = useEngine();
  const request = useComposerRequest();
  const [hostEl, setHostEl] = useState<HTMLElement | null>(null);
  const [dismissed, setDismissed] = useState<number | null>(null);
  const draft = useRef('');

  useEffect(() => {
    setHostEl(engine.frame()?.parentElement ?? null);
  }, [engine]);

  const open = request !== null && request !== dismissed;
  const close = useCallback(() => setDismissed(request), [request]);
  const add = useCallback(() => engine.store.set('docs:review:composer', Date.now()), [engine]);

  if (!hostEl) return null;

  return createPortal(
    <>
      {!open && <MarginAffordance onAdd={add} />}
      <AnimatePresence>{open && <InlineComposer key="composer" hostEl={hostEl} draft={draft} onClose={close} />}</AnimatePresence>
      <ReviewBalloon hostEl={hostEl} />
      <CursorLabels hostEl={hostEl} />
    </>,
    hostEl,
  );
}
