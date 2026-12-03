import {type CSSProperties, type ReactNode, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import clsx from 'clsx';
import {AnimatePresence, m} from 'framer-motion';
import {ChevronLeftIcon, ChevronRightIcon, CloseIcon, MinusIcon, PlayIcon, PlusIcon, ReplayIcon, TimeCircleIcon} from '@drime-docs/icons';
import {message, Trans, useTrans} from '../../../i18n';
import {IconButton} from '../../../ui';
import {PortalRootProvider} from '../../../ui/overlays/portal-root';
import {useEngine, useEngineValue} from '../../../engine/engine-context';
import {useSlideState} from '../slide-state';
import {PRESENTER_KEY} from './presenter-open';
import {StopIcon} from './icons';

interface Showing {
  slide: number;
  count: number;
}

interface LiveImage {
  src: string;
  width: number;
  height: number;
  matrix: number[];
}

interface LiveGif extends LiveImage {
  under: LiveImage | null;
}

interface LiveSlide {
  image?: string;
  width: number;
  height: number;
  gifs: LiveGif[];
}

const ROOT_ID = 'docs-presenter-root';
const STRIP_WIDTH = 128;
const SLIDE_WIDTH = 1280;
const EASE = [0.22, 1, 0.36, 1] as const;

function copyAttributes(from: Element, to: Element, keep: string[] = []) {
  [...to.attributes].forEach(attribute => {
    if (!keep.includes(attribute.name) && !from.hasAttribute(attribute.name)) to.removeAttribute(attribute.name);
  });
  [...from.attributes].forEach(attribute => {
    if (!keep.includes(attribute.name) && to.getAttribute(attribute.name) !== attribute.value) to.setAttribute(attribute.name, attribute.value);
  });
}

function sheetText(sheet: CSSStyleSheet | null | undefined) {
  try {
    return sheet ? [...sheet.cssRules].map(rule => rule.cssText).join('\n') : null;
  } catch {
    return null;
  }
}

function mirror(target: Window) {
  const doc = target.document;
  const copies = new Map<Node | CSSStyleSheet, Element>();

  const copyOf = (source: Element | CSSStyleSheet): Element | null => {
    if (source instanceof CSSStyleSheet) {
      const style = doc.createElement('style');
      style.textContent = sheetText(source) ?? '';
      return style;
    }
    if (source.nodeName === 'LINK') {
      const link = doc.createElement('link');
      link.rel = 'stylesheet';
      link.href = (source as HTMLLinkElement).href;
      if ((source as HTMLLinkElement).media) link.media = (source as HTMLLinkElement).media;
      return link;
    }
    const style = doc.createElement('style');
    style.textContent = sheetText((source as HTMLStyleElement).sheet as CSSStyleSheet) ?? source.textContent;
    return style;
  };

  const sync = () => {
    const sources: (Element | CSSStyleSheet)[] = [...document.querySelectorAll('link[rel~="stylesheet"], style'), ...(document.adoptedStyleSheets ?? [])];
    const wanted = new Set<Node | CSSStyleSheet>(sources);
    copies.forEach((copy, source) => {
      if (!wanted.has(source)) {
        copy.remove();
        copies.delete(source);
      }
    });
    sources.forEach(source => {
      let copy = copies.get(source);
      if (!copy) {
        copy = copyOf(source) ?? undefined;
        if (!copy) return;
        copies.set(source, copy);
      } else if (source instanceof HTMLStyleElement) {
        const text = sheetText(source.sheet as CSSStyleSheet) ?? source.textContent ?? '';
        if (copy.textContent !== text) copy.textContent = text;
      }
      if (copy.parentNode !== doc.head) doc.head.appendChild(copy);
    });
    copyAttributes(document.documentElement, doc.documentElement);
    copyAttributes(document.body, doc.body, ['style']);
    const icon = document.querySelector<HTMLLinkElement>('link[rel~="icon"]');
    let favicon = doc.head.querySelector<HTMLLinkElement>('link[rel~="icon"]');
    if (icon && favicon?.href !== icon.href) {
      favicon?.remove();
      favicon = doc.createElement('link');
      favicon.rel = 'icon';
      favicon.href = icon.href;
      doc.head.appendChild(favicon);
    }
  };

  let pending = 0;
  const schedule = () => {
    if (pending) return;
    pending = window.requestAnimationFrame(() => {
      pending = 0;
      if (!target.closed) sync();
    });
  };
  const isSheet = (node: Node) => node.nodeName === 'LINK' || node.nodeName === 'STYLE';
  const nodes = new MutationObserver(records => {
    if (records.some(record => record.type === 'characterData' || [...record.addedNodes, ...record.removedNodes].some(isSheet))) schedule();
  });
  nodes.observe(document.documentElement, {subtree: true, childList: true});
  nodes.observe(document.head, {subtree: true, characterData: true});
  const roots = new MutationObserver(schedule);
  roots.observe(document.documentElement, {attributes: true});
  roots.observe(document.body, {attributes: true});
  document.addEventListener('load', schedule, true);
  sync();
  return () => {
    nodes.disconnect();
    roots.disconnect();
    document.removeEventListener('load', schedule, true);
    window.cancelAnimationFrame(pending);
  };
}

function rootOf(target: Window) {
  const doc = target.document;
  let root = doc.getElementById(ROOT_ID);
  if (root) return root;
  if (!doc.head.querySelector('meta[name="viewport"]')) {
    const meta = doc.createElement('meta');
    meta.name = 'viewport';
    meta.content = 'width=device-width, initial-scale=1';
    doc.head.appendChild(meta);
  }
  doc.body.style.margin = '0';
  root = doc.createElement('div');
  root.id = ROOT_ID;
  doc.body.appendChild(root);
  return root;
}

function clock(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const mm = String(Math.floor((seconds % 3600) / 60)).padStart(2, '0');
  const ss = String(Math.floor(seconds % 60)).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function PresenterWindow({target}: {target: Window}) {
  const engine = useEngine();
  const root = useMemo(() => rootOf(target), [target]);
  const showing = useEngineValue('slide:show', args => (args[0] as Showing | null | undefined) ?? null, null, (a, b) => a?.slide === b?.slide && a?.count === b?.count);
  const started = useRef(false);

  useEffect(() => mirror(target), [target]);

  useEffect(() => {
    const closed = () => engine.store.set(PRESENTER_KEY, null);
    const leave = () => target.close();
    target.addEventListener('pagehide', closed);
    window.addEventListener('pagehide', leave);
    return () => {
      target.removeEventListener('pagehide', closed);
      window.removeEventListener('pagehide', leave);
    };
  }, [engine, target]);

  useEffect(() => {
    if (showing) started.current = true;
    else if (started.current) {
      started.current = false;
      engine.store.set(PRESENTER_KEY, null);
      target.close();
    }
  }, [showing, engine, target]);

  return createPortal(
    <PortalRootProvider value={root}>
      <PresenterView target={target} showing={showing} />
    </PortalRootProvider>,
    root,
  );
}

function useImages(indices: number[], width: number) {
  const engine = useEngine();
  const [images, setImages] = useState<Record<number, string>>({});
  const key = indices.join(',');
  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    void engine.client
      .host<Record<number, string>>('slideImages', key.split(',').map(Number), width)
      .then(result => !cancelled && setImages(current => ({...current, ...result})))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [engine, key, width]);
  return images;
}

function useLiveImages(indices: number[], width: number) {
  const engine = useEngine();
  const [slides, setSlides] = useState<Record<number, LiveSlide>>({});
  const key = indices.join(',');
  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    void engine.client
      .host<Record<number, LiveSlide>>('slideImagesWithGifs', key.split(',').map(Number), width)
      .then(result => !cancelled && setSlides(current => ({...current, ...result})))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [engine, key, width]);
  return slides;
}

const placed = (image: LiveImage) => ({href: image.src, width: image.width, height: image.height, transform: `matrix(${image.matrix.join(' ')})`});

function SlideGifs({slide}: {slide: LiveSlide}) {
  return (
    <svg
      viewBox={`0 0 ${slide.width} ${slide.height}`}
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden
      data-presenter-gifs={slide.gifs.length}
    >
      {slide.gifs.map((gif, index) => (
        <g key={index}>
          {gif.under && <image {...placed(gif.under)} />}
          <image {...placed(gif)} preserveAspectRatio="none" />
        </g>
      ))}
    </svg>
  );
}

function SlideFrame({live, ratio, children, className, data}: {live?: LiveSlide; ratio: number; children?: ReactNode; className?: string; data?: string}) {
  const animated = !!live && live.gifs.length > 0 && live.width > 0;
  const shown = live?.image;
  return (
    <div className="flex min-h-0 min-w-0 flex-auto items-center justify-center [container-type:size]">
      <div
        className={clsx('relative overflow-hidden bg-black', className)}
        style={{width: `min(100cqw, calc(100cqh * ${ratio}))`, aspectRatio: String(ratio)} as CSSProperties}
        data-presenter-frame={data}
      >
        {animated && <SlideGifs slide={live} />}
        {shown && <img src={shown} alt="" draggable={false} className={clsx('block h-full w-full select-none object-contain', animated && 'relative')} />}
        {children}
      </div>
    </div>
  );
}

function PresenterView({target, showing}: {target: Window; showing: Showing | null}) {
  const engine = useEngine();
  const {trans} = useTrans();
  const ratio = useSlideState(state => (state.height ? state.width / state.height : 16 / 9));
  const slide = showing?.slide ?? 0;
  const count = showing?.count ?? 0;
  const ended = !!showing && slide >= count;
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(true);
  const [now, setNow] = useState(() => new Date());
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [fontSize, setFontSize] = useState(18);
  const strip = useRef<HTMLDivElement>(null);
  const big = useLiveImages([slide, slide + 1].filter(index => index < count), SLIDE_WIDTH);
  const all = useImages(useMemo(() => Array.from({length: count}, (_, index) => index), [count]), STRIP_WIDTH * 2);

  useEffect(() => {
    target.document.title = `${trans(message('Presenter view'))} · ${document.title}`;
  }, [target, trans]);

  useEffect(() => {
    const timer = target.setInterval(() => {
      setNow(new Date());
      if (running) setElapsed(value => value + 1);
    }, 1000);
    return () => target.clearInterval(timer);
  }, [target, running]);

  useEffect(() => {
    if (ended || !count) return;
    void engine.client
      .host<Record<number, string>>('presentNotes', [slide])
      .then(result => setNotes(current => ({...current, ...result})))
      .catch(() => {});
  }, [engine, slide, count, ended]);

  useEffect(() => {
    strip.current?.querySelector(`[data-strip="${slide}"]`)?.scrollIntoView({behavior: 'smooth', block: 'nearest', inline: 'center'});
  }, [slide]);

  const step = useCallback((direction: number) => void engine.client.host('presentStep', direction).catch(() => {}), [engine]);
  const end = useCallback(() => void engine.client.host('presentEnd').catch(() => {}), [engine]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(event.key)) step(1);
      else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(event.key)) step(-1);
      else if (event.key === 'Home') void engine.client.host('presentGoTo', 0).catch(() => {});
      else if (event.key === 'End') void engine.client.host('presentGoTo', count - 1).catch(() => {});
      else if (event.key === 'Escape') end();
      else return;
      event.preventDefault();
    };
    target.addEventListener('keydown', onKey);
    return () => target.removeEventListener('keydown', onKey);
  }, [target, step, end, engine, count]);

  const text = notes[slide];
  const label = 'text-xs font-medium text-muted';

  return (
    <div className="office-shell flex h-screen min-h-0 flex-col gap-8 overflow-hidden bg-alt p-8 text-main antialiased" data-presenter-view>
      <header className="office-bubble flex h-56 flex-shrink-0 items-center gap-10 rounded-2xl border bg-paper px-16" data-presenter-header>
        <span className="min-w-0 flex-auto truncate text-sm font-semibold">
          <Trans message="Presenter view" />
        </span>
        <span className="flex items-center gap-6 rounded-full bg-alt px-12 py-6 text-sm font-medium tabular-nums" data-presenter-timer>
          <TimeCircleIcon size="xs" className="text-muted" />
          {clock(elapsed)}
        </span>
        <IconButton size="sm" aria-label={trans(running ? message('Pause timer') : message('Resume timer'))} onClick={() => setRunning(value => !value)} data-presenter-pause>
          {running ? <StopIcon /> : <PlayIcon />}
        </IconButton>
        <IconButton size="sm" aria-label={trans(message('Reset timer'))} onClick={() => setElapsed(0)} data-presenter-reset>
          <ReplayIcon />
        </IconButton>
        <span className="mx-2 h-20 w-px bg-divider" />
        <span className="text-sm tabular-nums text-muted" data-presenter-clock>
          {now.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}
        </span>
      </header>

      <div className="grid min-h-0 flex-auto grid-cols-[minmax(0,3fr)_minmax(260px,2fr)] gap-8 max-md:grid-cols-1 max-md:grid-rows-[minmax(0,3fr)_minmax(0,2fr)]" data-presenter-grid>
        <main className="office-bubble flex min-h-0 min-w-0 flex-col gap-12 rounded-2xl border bg-paper p-16">
          <div className="flex items-center justify-between gap-12">
            <span className={label}>
              <Trans message="Current slide" />
            </span>
            <span className="text-xs font-medium tabular-nums text-muted" data-presenter-counter>
              {ended ? <Trans message="End of presentation" /> : <Trans message=":current / :total" values={{current: slide + 1, total: count}} />}
            </span>
          </div>
          <AnimatePresence mode="popLayout" initial={false}>
            <m.div
              key={ended ? 'end' : slide}
              className="flex min-h-0 flex-auto"
              initial={{opacity: 0, scale: 0.985}}
              animate={{opacity: 1, scale: 1}}
              exit={{opacity: 0}}
              transition={{duration: 0.24, ease: EASE}}
            >
              <SlideFrame live={ended ? undefined : big[slide]} ratio={ratio} className="rounded-xl shadow-lg" data="current">
                {ended && (
                  <span className="absolute inset-0 flex items-center justify-center text-lg font-semibold text-white">
                    <Trans message="End of presentation" />
                  </span>
                )}
              </SlideFrame>
            </m.div>
          </AnimatePresence>
          <div className="flex items-center justify-center gap-8" data-presenter-controls>
            <IconButton variant="outline" size="lg" radius="rounded-full" disabled={slide <= 0} aria-label={trans(message('Previous slide'))} onClick={() => step(-1)} data-presenter-previous>
              <ChevronLeftIcon />
            </IconButton>
            <IconButton variant="flat" color="primary" size="lg" radius="rounded-full" disabled={ended} aria-label={trans(message('Next slide'))} onClick={() => step(1)} data-presenter-next-button>
              <ChevronRightIcon />
            </IconButton>
            <IconButton variant="outline" size="lg" radius="rounded-full" aria-label={trans(message('End slideshow'))} onClick={end} data-presenter-end>
              <CloseIcon />
            </IconButton>
          </div>
        </main>

        <aside className="flex min-h-0 min-w-0 flex-col gap-8">
          <section className="office-bubble flex min-h-0 flex-[0_1_auto] flex-col gap-10 rounded-2xl border bg-paper p-16">
            <span className={label}>
              <Trans message="Next slide" />
            </span>
            <div className="flex h-[clamp(96px,32vh,320px)] min-h-0">
              <SlideFrame live={slide + 1 < count ? big[slide + 1] : undefined} ratio={ratio} className="rounded-lg" data="next">
                {slide + 1 >= count && (
                  <span className="absolute inset-0 flex items-center justify-center bg-alt text-sm text-muted">
                    <Trans message="End of presentation" />
                  </span>
                )}
              </SlideFrame>
            </div>
          </section>
          <section className="office-bubble flex min-h-0 flex-auto flex-col gap-8 rounded-2xl border bg-paper p-16">
            <div className="flex items-center justify-between gap-8">
              <span className={label}>
                <Trans message="Speaker notes" />
              </span>
              <div className="flex items-center gap-2">
                <IconButton size="xs" aria-label={trans(message('Smaller text'))} onClick={() => setFontSize(size => Math.max(12, size - 2))}>
                  <MinusIcon />
                </IconButton>
                <IconButton size="xs" aria-label={trans(message('Larger text'))} onClick={() => setFontSize(size => Math.min(40, size + 2))}>
                  <PlusIcon />
                </IconButton>
              </div>
            </div>
            <div className="docs-scrollbar min-h-0 flex-auto overflow-y-auto whitespace-pre-wrap leading-relaxed" style={{fontSize}} data-presenter-notes>
              {text ? text : <span className="text-muted">{trans(message('No speaker notes for this slide.'))}</span>}
            </div>
          </section>
        </aside>
      </div>

      <div ref={strip} className="office-bubble docs-scrollbar flex h-[96px] flex-shrink-0 items-center gap-8 overflow-x-auto rounded-2xl border bg-paper px-12 [@media(max-height:560px)]:hidden" data-presenter-strip>
        {Array.from({length: count}, (_, index) => (
          <button
            key={index}
            type="button"
            data-strip={index}
            aria-current={index === slide}
            aria-label={trans(message('Go to slide :number', {values: {number: index + 1}}))}
            className={clsx(
              'docs-press relative flex-shrink-0 overflow-hidden rounded-lg border outline-none transition-shadow duration-150 focus-visible:ring-2 focus-visible:ring-primary/40',
              index === slide ? 'border-transparent ring-2 ring-primary ring-offset-2 ring-offset-paper' : 'border-divider hover:ring-2 hover:ring-divider',
            )}
            style={{width: STRIP_WIDTH, aspectRatio: String(ratio)}}
            onClick={() => void engine.client.host('presentGoTo', index).catch(() => {})}
          >
            {all[index] ? <img src={all[index]} alt="" draggable={false} className="block h-full w-full object-cover" /> : <span className="block h-full w-full bg-alt" />}
            <span className="absolute bottom-4 left-4 rounded-md bg-black/60 px-4 text-[10px] font-semibold tabular-nums text-white">{index + 1}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
