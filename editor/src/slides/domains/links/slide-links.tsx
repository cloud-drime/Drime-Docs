import {type ReactNode, type RefObject, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {LinkIcon} from '@drime-docs/icons';
import {message, type MessageDescriptor, Trans, useTrans} from '../../../i18n';
import {ConfirmationDialog, openExternal, Tooltip, useModifierNames} from '../../../ui';
import {useEngine, useEngineValue} from '../../../engine/engine-context';
import type {EngineHandle} from '../../../engine/engine-context';
import {useCommandRunner} from '../../../commands/command-context';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {LazyLinkCard} from '../../../media/links/lazy';
import {linkParts} from '../../../media/links/link-preview';
import {useEditing} from '../slide-state';

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface SlideLink {
  kind: 'object' | 'text';
  url: string;
  tooltip: string;
  rect: Box;
  clip: Box | null;
}

interface SlideLinkHover extends SlideLink {
  modifier: boolean;
}

interface LinkClick {
  url: string;
  safe: boolean;
  context: 'show' | 'edit';
}

const GAP = 8;
const MARGIN = 8;
const BADGE = 28;

const JUMPS: Record<string, MessageDescriptor> = {
  'ppaction://hlinkshowjump?jump=nextslide': message('Next slide'),
  'ppaction://hlinkshowjump?jump=previousslide': message('Previous slide'),
  'ppaction://hlinkshowjump?jump=firstslide': message('First slide'),
  'ppaction://hlinkshowjump?jump=lastslide': message('Last slide'),
};

function internalLabel(url: string): MessageDescriptor | null {
  const jump = JUMPS[url.toLowerCase()];
  if (jump) return jump;
  const slide = /^ppaction:\/\/hlinksldjumpslide(\d+)$/i.exec(url);
  return slide ? message('Slide :n', {values: {n: Number(slide[1]) + 1}}) : null;
}

const isInternal = (url: string) => /^ppaction:\/\//i.test(url);
const isSafe = (url: string) => /^(https?:|mailto:)/i.test(url.trim());

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function onScreen(engine: EngineHandle, link: {rect: Box; clip: Box | null}) {
  const frame = engine.frame()?.getBoundingClientRect();
  if (!frame) return null;
  const view = link.clip ?? {left: 0, top: 0, right: frame.width, bottom: frame.height};
  const area = {
    left: Math.max(frame.left + view.left, 0),
    top: Math.max(frame.top + view.top, 0),
    right: Math.min(frame.left + view.right, window.innerWidth),
    bottom: Math.min(frame.top + view.bottom, window.innerHeight),
  };
  const box = {left: frame.left + link.rect.left, top: frame.top + link.rect.top, right: frame.left + link.rect.right, bottom: frame.top + link.rect.bottom};
  const visible = box.bottom > area.top && box.top < area.bottom && box.right > area.left && box.left < area.right;
  return visible ? {area, box} : null;
}

function usePlacement(ref: RefObject<HTMLElement>, place: (element: HTMLElement) => {x: number; y: number} | null, key: string) {
  const placeRef = useRef(place);
  placeRef.current = place;
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const apply = () => {
      const spot = placeRef.current(element);
      element.style.visibility = spot ? '' : 'hidden';
      if (spot) element.style.transform = `translate3d(${Math.round(spot.x)}px, ${Math.round(spot.y)}px, 0)`;
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(element);
    window.addEventListener('resize', apply);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', apply);
    };
  }, [ref, key]);
}

function useOpenLink() {
  const engine = useEngine();
  return (url: string, context: 'show' | 'edit') => {
    if (isInternal(url)) {
      void engine.client.host('slideLinkFollow', url).catch(() => {});
      return;
    }
    if (isSafe(url)) {
      openExternal(url);
      return;
    }
    if (context === 'show') return;
    void openEngineDialog(engine, ConfirmationDialog, {
      title: <Trans message="Open this link?" />,
      body: <Trans message="This location may be unsafe: :url. Only open links from sources you trust. Do you want to continue?" values={{url}} />,
      confirm: <Trans message="Open" />,
    }).then(confirmed => {
      if (confirmed) openExternal(url);
    });
  };
}

function SelectedLinkCard({link}: {link: SlideLink}) {
  const engine = useEngine();
  const editing = useEditing();
  const run = useCommandRunner();
  const open = useOpenLink();
  const ref = useRef<HTMLDivElement>(null);
  const label = internalLabel(link.url);

  usePlacement(
    ref,
    element => {
      const spot = onScreen(engine, link);
      if (!spot) return null;
      const {area, box} = spot;
      const width = element.offsetWidth;
      const height = element.offsetHeight;
      let y = box.bottom + GAP;
      if (y + height > area.bottom - MARGIN) {
        const above = box.top - GAP - height;
        y = above >= area.top + MARGIN ? above : clamp(y, area.top + MARGIN, area.bottom - MARGIN - height);
      }
      const x = clamp(clamp(box.left, area.left + MARGIN, area.right - MARGIN - width), MARGIN, window.innerWidth - MARGIN - width);
      return {x, y: clamp(y, MARGIN, window.innerHeight - MARGIN - height)};
    },
    JSON.stringify(link),
  );

  return createPortal(
    <div ref={ref} className="fixed left-0 top-0 z-[15]" style={{visibility: 'hidden'}} data-slide-link-card={link.kind} onMouseDown={event => event.preventDefault()}>
      <LazyLinkCard
        url={link.url}
        label={label ? <Trans {...label} /> : undefined}
        editable={editing}
        onOpen={() => open(link.url, 'edit')}
        onEdit={() => run('insert.link')}
        onRemove={() => run('insert.link-remove')}
      />
    </div>,
    document.body,
  );
}

function HoverHint({url, children}: {url: string; children?: ReactNode}) {
  const label = internalLabel(url);
  const key = useModifierNames().mod;
  return (
    <span className="block max-w-[320px]">
      <span className="block break-all">{label ? <Trans {...label} /> : linkParts(url).kind === 'web' ? url : linkParts(url).short}</span>
      <span className="block opacity-70">
        <Trans message=":key + click to open the link" values={{key}} />
      </span>
      {children}
    </span>
  );
}

function LinkBadge({hover, onOver}: {hover: SlideLinkHover; onOver(over: boolean): void}) {
  const engine = useEngine();
  const open = useOpenLink();
  const {trans} = useTrans();
  const ref = useRef<HTMLButtonElement>(null);
  const overRef = useRef(onOver);
  overRef.current = onOver;
  useEffect(() => () => overRef.current(false), []);

  usePlacement(
    ref,
    () => {
      const spot = onScreen(engine, hover);
      if (!spot) return null;
      const {area, box} = spot;
      const roomy = box.right - box.left >= BADGE * 2 && box.bottom - box.top >= BADGE + 16;
      const x = roomy ? box.right - GAP - BADGE : box.right + 4;
      const y = roomy ? box.top + GAP : box.top - BADGE / 2;
      return {x: clamp(x, area.left + 4, area.right - BADGE - 4), y: clamp(y, area.top + 4, area.bottom - BADGE - 4)};
    },
    JSON.stringify(hover.rect) + JSON.stringify(hover.clip),
  );

  return createPortal(
    <Tooltip label={<HoverHint url={hover.url} />} placement="top" delay={250} offset={6}>
      <button
        ref={ref}
        type="button"
        aria-label={trans(message('Open link'))}
        data-slide-link-badge
        className="fixed left-0 top-0 z-[14] flex h-28 w-28 items-center justify-center rounded-full border border-divider bg-paper text-main shadow-lg outline-none transition-colors duration-150 hover:bg-hover focus-visible:ring-2 focus-visible:ring-primary/40"
        style={{visibility: 'hidden'}}
        onMouseDown={event => event.preventDefault()}
        onMouseEnter={() => onOver(true)}
        onMouseLeave={() => onOver(false)}
        onClick={() => open(hover.url, 'edit')}
      >
        <LinkIcon size="xs" />
      </button>
    </Tooltip>,
    document.body,
  );
}

function TextLinkHint({hover}: {hover: SlideLinkHover}) {
  const engine = useEngine();
  const ref = useRef<HTMLDivElement>(null);
  usePlacement(
    ref,
    element => {
      const spot = onScreen(engine, hover);
      if (!spot) return null;
      const x = clamp(spot.box.left + 6, MARGIN, window.innerWidth - MARGIN - element.offsetWidth);
      const above = spot.box.top - 14 - element.offsetHeight;
      return {x, y: above >= MARGIN ? above : spot.box.bottom + 18};
    },
    JSON.stringify(hover.rect),
  );
  return createPortal(
    <div
      ref={ref}
      role="tooltip"
      data-slide-link-hint
      className="docs-tooltip pointer-events-none fixed left-0 top-0 rounded-[10px] px-10 py-5 text-xs font-medium leading-[18px] shadow-lg"
      style={{visibility: 'hidden', zIndex: 55000}}
    >
      <HoverHint url={hover.url} />
    </div>,
    document.body,
  );
}

export function SlideLinks() {
  const engine = useEngine();
  const open = useOpenLink();
  const openRef = useRef(open);
  openRef.current = open;
  const link = useEngineValue<SlideLink | null>('slide:link', args => (args[0] as SlideLink | null) ?? null, null);
  const hover = useEngineValue<SlideLinkHover | null>('slide:link-hover', args => (args[0] as SlideLinkHover | null) ?? null, null);
  const [kept, setKept] = useState<SlideLinkHover | null>(null);
  const [overBadge, setOverBadge] = useState(false);

  useEffect(() => {
    if (hover?.kind === 'object') setKept(hover);
  }, [hover]);

  useEffect(
    () =>
      engine.store.subscribe('docs:hyperlink-click', () => {
        const click = engine.store.get('docs:hyperlink-click')?.[0] as LinkClick | undefined;
        if (!click?.url) return;
        if (click.context === 'show' && engine.host.videos?.detect(click.url)) return;
        openRef.current(click.url, click.context);
      }),
    [engine],
  );

  const badge = hover?.kind === 'object' ? hover : overBadge && !hover ? kept : null;
  return (
    <>
      {link && <SelectedLinkCard link={link} />}
      {badge && !link && <LinkBadge hover={badge} onOver={setOverBadge} />}
      {hover?.kind === 'text' && <TextLinkHint hover={hover} />}
    </>
  );
}
