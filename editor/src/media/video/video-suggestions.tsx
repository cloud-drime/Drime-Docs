import {useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence, m} from 'framer-motion';
import clsx from 'clsx';
import {PlayIcon, VideoIcon} from '@drime-docs/icons';
import {message, Trans, useTrans} from '../../i18n';
import {Spinner, toast, usePortalRoot} from '../../ui';
import {useEngine} from '../../engine/engine-context';
import type {DocsVideo, VideoProvider} from '../../host/docs-host';

type Rect = {x: number; y: number; w: number; h: number};

interface Suggestion {
  url: string;
  rect: Rect;
  state: 'ready' | 'busy';
}

interface Hover {
  url: string;
  provider: string;
  title: string;
  rect: Rect;
  src: string;
  selected?: boolean;
}

const EDGE = 8;
const HIDE_MS = 220;
const SURFACE = 'border border-divider bg-paper text-main shadow-xl';
const MOTION = {
  initial: {opacity: 0, scale: 0.98, y: 4},
  animate: {opacity: 1, scale: 1, y: 0},
  exit: {opacity: 0, scale: 0.98, y: 4},
  transition: {duration: 0.12, ease: 'easeOut'},
} as const;

function useFrameBox() {
  const engine = useEngine();
  return engine.frame()?.getBoundingClientRect() ?? null;
}

function clampLeft(left: number, width: number) {
  return Math.min(Math.max(EDGE, left), Math.max(EDGE, window.innerWidth - EDGE - width));
}

function ProviderMark({provider, size = 16}: {provider: VideoProvider | undefined; size?: number}) {
  return (
    <span className="flex flex-shrink-0 items-center justify-center text-muted [&>svg]:h-full [&>svg]:w-full" style={{width: size, height: size}}>
      {provider?.icon ?? <VideoIcon size="sm" />}
    </span>
  );
}

export function PasteVideoSuggestion() {
  const engine = useEngine();
  const {trans} = useTrans();
  const portal = usePortalRoot();
  const videos = engine.host.videos;
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);
  const [video, setVideo] = useState<DocsVideo | null>(null);
  const [size, setSize] = useState({w: 0, h: 0});
  const panel = useRef<HTMLDivElement>(null);
  const lookups = useRef(new Map<string, Promise<DocsVideo>>());
  const frame = useFrameBox();

  const lookup = useCallback(
    (url: string) => {
      let pending = lookups.current.get(url);
      if (!pending && videos) {
        pending = videos.resolve(url);
        lookups.current.set(url, pending);
        pending.catch(() => lookups.current.delete(url));
      }
      return pending ?? Promise.reject(new Error('No videos'));
    },
    [videos],
  );

  useEffect(() => {
    if (!videos) return;
    let current = '';
    const offSuggest = engine.store.subscribe('media:paste-suggest', () => {
      const next = (engine.store.get('media:paste-suggest')?.[0] as Suggestion | null | undefined) ?? null;
      if (next && !videos.detect(next.url)) return;
      setSuggestion(next);
      if (!next) return;
      if (next.url !== current) {
        current = next.url;
        setVideo(null);
        lookup(next.url).then(
          found => current === next.url && setVideo(found),
          () => {},
        );
      }
    });
    const offAccept = engine.store.subscribe('media:paste-accept', () => {
      const accepted = engine.store.get('media:paste-accept')?.[0] as {url: string} | undefined;
      if (!accepted) return;
      lookup(accepted.url)
        .then(found => engine.client.host<string | false | null>('videoReplaceLink', found))
        .then(
          result => {
            if (result === null) toast.danger(message("The video couldn't be added. Try again."));
            if (result !== false) engine.focus();
          },
          () => {
            void engine.client.host('videoSuggestion', 'dismiss').catch(() => {});
            toast.danger(message("This video can't be added"));
          },
        );
    });
    return () => {
      offSuggest();
      offAccept();
    };
  }, [engine, videos, lookup]);

  const shown = !!suggestion;
  useEffect(() => {
    if (!shown) return;
    const onPointer = (event: PointerEvent) => {
      if (panel.current && !panel.current.contains(event.target as Node)) void engine.client.host('videoSuggestion', 'dismiss').catch(() => {});
    };
    window.addEventListener('pointerdown', onPointer, true);
    return () => window.removeEventListener('pointerdown', onPointer, true);
  }, [engine, shown]);

  useLayoutEffect(() => {
    if (!panel.current) return;
    const {offsetWidth: w, offsetHeight: h} = panel.current;
    if (w !== size.w || h !== size.h) setSize({w, h});
  });

  const provider = suggestion && videos ? videos.providers.find(item => item.id === videos.detect(suggestion.url)) : undefined;
  let where: {left: number; top: number} | null = null;
  if (suggestion && frame) {
    const below = frame.top + suggestion.rect.y + suggestion.rect.h + 8;
    const above = frame.top + suggestion.rect.y - 8 - size.h;
    where = {left: clampLeft(frame.left + suggestion.rect.x - 14, size.w), top: below + size.h > window.innerHeight - EDGE && above > EDGE ? above : below};
  }
  const busy = suggestion?.state === 'busy';

  return createPortal(
    <AnimatePresence>
      {suggestion && where && (
        <m.div
          key="video-paste-suggestion"
          ref={panel}
          role="dialog"
          aria-label={trans(message('Replace with the video'))}
          data-video-suggestion={busy ? 'busy' : 'ready'}
          {...MOTION}
          className={clsx('fixed z-[58] rounded-2xl p-5', SURFACE)}
          style={{left: where.left, top: where.top, visibility: size.w ? undefined : 'hidden'}}
          onMouseDown={event => event.preventDefault()}
        >
          <button
            type="button"
            disabled={busy}
            data-video-suggestion-accept
            className="flex h-40 w-full items-center gap-10 whitespace-nowrap rounded-[10px] pl-6 pr-6 text-left text-sm text-main outline-none enabled:hover:bg-hover focus-visible:bg-hover"
            onClick={() => void engine.client.host('videoSuggestion', 'accept').catch(() => {})}
          >
            <span className="relative flex h-28 w-[50px] flex-shrink-0 items-center justify-center overflow-hidden rounded-md bg-alt">
              {video?.poster ? <img src={video.poster} alt="" draggable={false} className="absolute inset-0 h-full w-full object-cover" /> : <ProviderMark provider={provider} />}
              {video?.poster && provider?.icon && (
                <span className="absolute bottom-2 right-2 flex h-14 w-14 items-center justify-center rounded-[4px] bg-paper/90 p-1 [&>svg]:h-full [&>svg]:w-full">{provider.icon}</span>
              )}
            </span>
            <span className="min-w-0 flex-auto">
              <span className="block font-medium">
                <Trans message="Replace with the video" />
              </span>
              {(video?.title || provider) && <span className="block max-w-[220px] truncate text-xs text-muted">{video?.title || provider?.name}</span>}
            </span>
            {busy ? (
              <Spinner size={16} />
            ) : (
              <kbd className="ml-6 inline-flex h-22 min-w-22 items-center justify-center rounded-md border border-divider bg-alt px-6 font-sans text-xs leading-none text-muted">Tab</kbd>
            )}
          </button>
        </m.div>
      )}
    </AnimatePresence>,
    portal ?? document.body,
  );
}

export function VideoHoverCard() {
  const engine = useEngine();
  const {trans} = useTrans();
  const portal = usePortalRoot();
  const videos = engine.host.videos;
  const [hover, setHover] = useState<Hover | null>(null);
  const [size, setSize] = useState({w: 0, h: 0});
  const card = useRef<HTMLDivElement>(null);
  const inside = useRef(false);
  const timer = useRef(0);
  const frame = useFrameBox();

  useEffect(() => {
    if (!videos) return;
    const off = engine.store.subscribe('media:hover', () => {
      const next = (engine.store.get('media:hover')?.[0] as Hover | null | undefined) ?? null;
      window.clearTimeout(timer.current);
      if (next && !next.selected && videos.detect(next.url)) {
        setHover(next);
        return;
      }
      timer.current = window.setTimeout(() => !inside.current && setHover(null), HIDE_MS);
    });
    const offPlay = engine.store.subscribe('media:play', () => setHover(null));
    return () => {
      off();
      offPlay();
      window.clearTimeout(timer.current);
    };
  }, [engine, videos]);

  useLayoutEffect(() => {
    if (!card.current) return;
    const {offsetWidth: w, offsetHeight: h} = card.current;
    if (w !== size.w || h !== size.h) setSize({w, h});
  });

  const provider = hover && videos ? videos.providers.find(item => item.id === hover.provider) : undefined;
  let where: {left: number; top: number} | null = null;
  if (hover && frame) {
    const roomy = hover.rect.w >= size.w + 20 && hover.rect.h >= size.h + 20;
    const top = roomy ? frame.top + hover.rect.y + hover.rect.h - size.h - 10 : frame.top + hover.rect.y + hover.rect.h + 6;
    where = {left: clampLeft(frame.left + hover.rect.x + (roomy ? 10 : 0), size.w), top: Math.min(top, window.innerHeight - EDGE - size.h)};
  }

  const play = () => {
    if (!hover) return;
    void engine.client.host('videoPlay', {url: hover.url, provider: hover.provider, title: hover.title, src: hover.src, rect: hover.rect}).catch(() => {});
    setHover(null);
  };

  const title = hover?.title || provider?.name || trans(message('Video'));

  return createPortal(
    <AnimatePresence>
      {hover && where && (
        <m.div
          key="video-hover-card"
          ref={card}
          role="group"
          aria-label={title}
          data-video-hover-card={hover.provider}
          {...MOTION}
          className={clsx('fixed z-[57] flex items-center gap-10 rounded-2xl py-5 pl-10 pr-5', SURFACE)}
          style={{left: where.left, top: where.top, visibility: size.w ? undefined : 'hidden'}}
          onMouseEnter={() => {
            inside.current = true;
            window.clearTimeout(timer.current);
          }}
          onMouseLeave={() => {
            inside.current = false;
            timer.current = window.setTimeout(() => setHover(null), HIDE_MS);
          }}
          onMouseDown={event => event.preventDefault()}
        >
          <ProviderMark provider={provider} size={18} />
          <span className="min-w-0 max-w-[240px]">
            <span className="block truncate text-sm font-medium" data-video-hover-title>
              {title}
            </span>
            {provider && hover.title && <span className="block truncate text-xs text-muted">{provider.name}</span>}
          </span>
          <button
            type="button"
            aria-label={trans(message('Play video'))}
            title={trans(message('Play video'))}
            data-video-hover-play
            onClick={play}
            className="docs-press ml-2 flex h-32 w-32 flex-shrink-0 items-center justify-center rounded-[10px] bg-primary text-on-primary outline-none transition-colors hover:bg-primary-dark focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            <PlayIcon size="sm" />
          </button>
        </m.div>
      )}
    </AnimatePresence>,
    portal ?? document.body,
  );
}
