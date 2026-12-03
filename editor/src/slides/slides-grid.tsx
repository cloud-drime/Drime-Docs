import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import clsx from 'clsx';
import {CommentsIcon, MinusIcon, PlusIcon} from '@drime-docs/icons';
import {message, Trans, useTrans} from '../i18n';
import {Tooltip} from '../ui';
import {useEngine} from '../engine/engine-context';
import {usePhone} from '../shell/responsive';
import {useSlideState} from './domains/slide-state';
import {GRID_VIEW} from './domains/view';
import {useCommentCounts} from './domains/review/state';

const SIZES = [160, 220, 300, 400];
const BATCH = 8;
const PHONE_PADDING = 16;
const COLUMN_GAP = 20;

function fittedWidth(element: HTMLElement | null) {
  if (!element) return 0;
  const room = element.clientWidth - 2 * PHONE_PADDING;
  const columns = Math.max(1, Math.floor((room + COLUMN_GAP) / (SIZES[1] + COLUMN_GAP)));
  return Math.floor((room - (columns - 1) * COLUMN_GAP) / columns);
}

export function SlideGrid() {
  const engine = useEngine();
  const {trans} = useTrans();
  const phone = usePhone();
  const count = useSlideState(state => state.count);
  const current = useSlideState(state => state.current);
  const hidden = useSlideState(state => state.hidden);
  const ratio = useSlideState(state => state.height / state.width);
  const counts = useCommentCounts();
  const [size, setSize] = useState(1);
  const [fitted, setFitted] = useState(0);
  const [images, setImages] = useState<Record<number, string>>({});
  const root = useRef<HTMLDivElement>(null);
  const width = phone && fitted ? fitted : SIZES[size];

  useLayoutEffect(() => {
    if (!phone) return;
    const fit = () => setFitted(fittedWidth(root.current));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [phone]);

  useEffect(() => {
    root.current?.focus({preventScroll: true});
    root.current?.querySelector(`[data-grid-slide="${current}"]`)?.scrollIntoView({block: 'center'});
  }, []);

  useEffect(() => {
    let cancelled = false;
    const indices = Array.from({length: count}, (_, index) => index);
    const render = async (from: number) => {
      const batch = indices.slice(from, from + BATCH);
      if (!batch.length || cancelled) return;
      const rendered = await engine.client.host<Record<number, string>>('slideImages', batch, Math.round(width * Math.min(2, window.devicePixelRatio || 1))).catch(() => ({}));
      if (cancelled) return;
      setImages(previous => ({...previous, ...rendered}));
      window.requestAnimationFrame(() => void render(from + BATCH));
    };
    void render(0);
    return () => {
      cancelled = true;
    };
  }, [engine, count, width]);

  const close = (index?: number) => {
    if (index !== undefined) void engine.client.host('slideGoTo', index);
    engine.store.set(GRID_VIEW, false);
    engine.focus();
  };

  const step = 'docs-press flex h-32 w-32 items-center justify-center rounded-full outline-none hover:bg-hover disabled:opacity-40';
  return (
    <div
      ref={root}
      tabIndex={-1}
      data-slide-grid
      className="absolute inset-0 z-20 flex flex-col overflow-hidden rounded-2xl border border-[color:var(--office-hairline)] bg-paper outline-none"
      onKeyDown={event => {
        if (event.key !== 'Escape') return;
        event.stopPropagation();
        close();
      }}
    >
      <div className={clsx('docs-scrollbar min-h-0 flex-auto overflow-y-auto', phone ? 'p-16' : 'p-24 pb-76')}>
        <div className="grid justify-start gap-x-20 gap-y-24" style={{gridTemplateColumns: `repeat(auto-fill, ${width}px)`}}>
          {Array.from({length: count}, (_, index) => (
            <button
              key={index}
              type="button"
              data-grid-slide={index}
              className="docs-press group flex flex-col gap-8 text-left outline-none"
              onClick={() => close(index)}
            >
              <span
                className={clsx(
                  'relative block overflow-hidden rounded-xl border bg-white transition-shadow',
                  index === current ? 'border-transparent ring-2 ring-primary ring-offset-2 ring-offset-paper' : 'border-divider group-hover:ring-2 group-hover:ring-divider',
                  hidden[index] && 'opacity-50',
                )}
                style={{width, height: Math.round(width * ratio)}}
              >
                {images[index] && <img src={images[index]} alt="" draggable={false} className="block h-full w-full" />}
              </span>
              <span className="flex items-center gap-8 pl-2 text-xs tabular-nums text-muted">
                {index + 1}
                {counts[index] > 0 && (
                  <span className="flex items-center gap-4 font-medium" data-grid-comments={counts[index]} aria-label={trans(message(':count comments', {values: {count: counts[index]}}))}>
                    <CommentsIcon size={12} />
                    {counts[index]}
                  </span>
                )}
              </span>
            </button>
          ))}
        </div>
      </div>
      <div className={clsx('pointer-events-none absolute inset-x-0 bottom-16 justify-center', phone ? 'hidden' : 'flex')}>
        <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-divider bg-paper p-2 shadow-sm">
          <Tooltip label={<Trans message="Smaller" />}>
            <button type="button" aria-label={trans(message('Smaller'))} className={step} disabled={size === 0} onClick={() => setSize(size - 1)}>
              <MinusIcon size="sm" />
            </button>
          </Tooltip>
          <Tooltip label={<Trans message="Larger" />}>
            <button type="button" aria-label={trans(message('Larger'))} className={step} disabled={size === SIZES.length - 1} onClick={() => setSize(size + 1)}>
              <PlusIcon size="sm" />
            </button>
          </Tooltip>
        </div>
      </div>
    </div>
  );
}
