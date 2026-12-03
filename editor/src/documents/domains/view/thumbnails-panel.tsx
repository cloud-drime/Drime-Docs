import {useCallback, useEffect, useRef, useState} from 'react';
import clsx from 'clsx';
import {message, Trans, useTrans} from '../../../i18n';
import {Slider} from '../../../ui';
import {useCommandRunner} from '../../../commands/command-context';
import {EngineHandle, useEngine, useEngineEvent, useEngineValue} from '../../../engine/engine-context';
import {PanelFrame} from '../../../shell/panels/panel-frame';
import {usePanelPresence} from './view-state';

const SIZE_KEY = 'docs.thumbnail-size';
const MIN_WIDTH = 96;
const MAX_WIDTH = 288;
const DEFAULT_ASPECT = 297 / 210;
const RENDER_STEP = 120;
const INVALIDATE_DELAY_MS = 500;

interface Thumbnail {
  image: string;
  width: number;
  height: number;
}

function readSize(): number {
  try {
    const stored = Number(localStorage.getItem(SIZE_KEY));
    return stored >= 0 && stored <= 100 && localStorage.getItem(SIZE_KEY) !== null ? stored : 50;
  } catch {
    return 50;
  }
}

class ThumbnailQueue {
  private tail: Promise<unknown> = Promise.resolve();

  constructor(private readonly engine: EngineHandle) {}

  render(page: number, width: number): Promise<Thumbnail | null> {
    const run = () => this.engine.client.host<Thumbnail | null>('pageThumbnail', page, width).catch(() => null);
    const result = this.tail.then(run, run);
    this.tail = result;
    return result;
  }
}

function PageThumbnail({
  page,
  cssWidth,
  renderWidth,
  generation,
  current,
  queue,
  register,
  onOpen,
}: {
  page: number;
  cssWidth: number;
  renderWidth: number;
  generation: number;
  current: boolean;
  queue: ThumbnailQueue;
  register: (element: Element | null, onVisible: (visible: boolean) => void) => void;
  onOpen: () => void;
}) {
  const [thumbnail, setThumbnail] = useState<Thumbnail | null>(null);
  const [visible, setVisible] = useState(false);
  const rendered = useRef({generation: -1, width: 0});
  const element = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    register(element.current, setVisible);
    return () => register(element.current, () => {});
  }, [register]);

  useEffect(() => {
    if (!visible) return;
    if (rendered.current.generation === generation && rendered.current.width >= renderWidth) return;
    rendered.current = {generation, width: renderWidth};
    let cancelled = false;
    void queue.render(page, renderWidth).then(next => {
      if (!cancelled && next) setThumbnail(next);
    });
    return () => {
      cancelled = true;
    };
  }, [visible, generation, renderWidth, page, queue]);

  const aspect = thumbnail ? thumbnail.height / thumbnail.width : DEFAULT_ASPECT;
  return (
    <button
      ref={element}
      type="button"
      aria-current={current ? 'page' : undefined}
      className={clsx('flex flex-col items-center gap-4 rounded-lg p-4 outline-none focus-visible:bg-hover', current ? 'bg-selected' : 'hover:bg-hover')}
      style={{width: cssWidth + 8}}
      onClick={onOpen}
    >
      <span
        className="block overflow-hidden rounded-[4px] border border-divider bg-white"
        style={{width: cssWidth, height: Math.round(cssWidth * aspect)}}
      >
        {thumbnail && <img src={thumbnail.image} alt="" draggable={false} className="block h-full w-full" />}
      </span>
      <span className="text-xs tabular-nums text-muted">{page + 1}</span>
    </button>
  );
}

export function ThumbnailsPanel() {
  const engine = useEngine();
  const {trans} = useTrans();
  const runCommand = useCommandRunner();
  usePanelPresence('thumbnails');
  const pages = useEngineValue('asc_onCountPages', args => Number(args[0]), 1);
  const current = useEngineValue('asc_onCurrentPage', args => Number(args[0]), 0);
  const [size, setSize] = useState(readSize);
  const [generation, setGeneration] = useState(0);
  const queueRef = useRef<ThumbnailQueue>();
  queueRef.current ??= new ThumbnailQueue(engine);
  const scroller = useRef<HTMLDivElement | null>(null);
  const callbacks = useRef(new Map<Element, (visible: boolean) => void>());
  const observer = useRef<IntersectionObserver | null>(null);

  useEffect(() => {
    const instance = new IntersectionObserver(
      entries => entries.forEach(entry => callbacks.current.get(entry.target)?.(entry.isIntersecting)),
      {root: scroller.current, rootMargin: '200px'},
    );
    observer.current = instance;
    callbacks.current.forEach((_, element) => instance.observe(element));
    return () => instance.disconnect();
  }, []);

  const register = useCallback((element: Element | null, onVisible: (visible: boolean) => void) => {
    if (!element) return;
    callbacks.current.set(element, onVisible);
    observer.current?.observe(element);
  }, []);

  const timer = useRef<number>();
  const invalidate = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setGeneration(value => value + 1), INVALIDATE_DELAY_MS);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  useEngineEvent('asc_onDocumentModifiedChanged', (modified: boolean) => {
    if (!modified) invalidate();
  });
  useEngineEvent('asc_onCountPages', invalidate);

  const changeSize = (value: number) => {
    setSize(value);
    try {
      localStorage.setItem(SIZE_KEY, String(value));
    } catch {}
  };

  const cssWidth = Math.round(MIN_WIDTH + ((MAX_WIDTH - MIN_WIDTH) * size) / 100);
  const pixelWidth = Math.ceil(cssWidth * (window.devicePixelRatio || 1));
  const renderWidth = Math.ceil(pixelWidth / RENDER_STEP) * RENDER_STEP;

  useEffect(() => {
    scroller.current?.querySelector('[aria-current="page"]')?.scrollIntoView({block: 'nearest'});
  }, [current]);

  return (
    <PanelFrame title={<Trans message="Page thumbnails" />} onClose={() => runCommand('view.thumbnails')}>
      <div className="flex-shrink-0 px-16 py-12">
        <Slider value={size} onChange={changeSize} min={0} max={100} step={1} size="xs" aria-label={trans(message('Thumbnail size'))} showValue={false} />
      </div>
      <div ref={scroller} className="docs-scrollbar min-h-0 flex-auto overflow-y-auto px-16 pb-16">
        <div className="flex flex-wrap justify-center gap-6">
          {Array.from({length: pages}, (_, page) => (
            <PageThumbnail
              key={page}
              page={page}
              cssWidth={cssWidth}
              renderWidth={renderWidth}
              generation={generation}
              current={page === current}
              queue={queueRef.current!}
              register={register}
              onOpen={() => {
                void engine.client.call('goToPage', page);
                engine.focus();
              }}
            />
          ))}
        </div>
      </div>
    </PanelFrame>
  );
}
