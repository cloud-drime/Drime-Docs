import {type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence, m} from 'framer-motion';
import clsx from 'clsx';
import {CloseIcon, ExitFullscreenIcon, ExternalLinkIcon, FullscreenIcon} from '@drime-docs/icons';
import {message, useTrans} from '../../i18n';
import {usePortalRoot} from '../../ui';
import {useEngine} from '../../engine/engine-context';
import {STORAGE_VIDEO_PROVIDER, type VideoProviderId} from '../../host/docs-host';

type Box = {x: number; y: number; w: number; h: number};

interface PlayRequest {
  id: string;
  url: string;
  provider: VideoProviderId;
  title?: string;
  rect: Box;
  clip?: Box | null;
  context: 'edit' | 'show';
}

const MIN_WIDTH = 480;
const EDGE = 12;
const EASE = [0.22, 1, 0.36, 1] as const;
const WEB_URL = /^https?:\/\//i;
const EMBED_URL = /^https:\/\//i;

function inPlace(rect: Box, frame: DOMRect, clip: Box | null | undefined) {
  const left = frame.left + rect.x;
  const top = frame.top + rect.y;
  const area = clip ? {left: frame.left + clip.x, top: frame.top + clip.y, right: frame.left + clip.x + clip.w, bottom: frame.top + clip.y + clip.h} : frame;
  const inset = [Math.max(0, area.top - top), Math.max(0, left + rect.w - area.right), Math.max(0, top + rect.h - area.bottom), Math.max(0, area.left - left)];
  const hidden = inset[0] + inset[2] >= rect.h || inset[1] + inset[3] >= rect.w;
  return {
    style: {left, top, width: rect.w, height: rect.h, clipPath: inset.some(Boolean) ? `inset(${inset.map(value => `${value}px`).join(' ')})` : undefined, visibility: hidden ? ('hidden' as const) : undefined},
    controlsTop: inset[0],
  };
}

function placement(rect: Box, frame: DOMRect, ratio: number) {
  let w = rect.w;
  let h = rect.h;
  if (w < MIN_WIDTH) {
    w = Math.min(MIN_WIDTH, window.innerWidth - 2 * EDGE);
    h = w / ratio;
  }
  const cx = frame.left + rect.x + rect.w / 2;
  const cy = frame.top + rect.y + rect.h / 2;
  const left = Math.min(Math.max(EDGE, cx - w / 2), Math.max(EDGE, window.innerWidth - EDGE - w));
  const top = Math.min(Math.max(EDGE, cy - h / 2), Math.max(EDGE, window.innerHeight - EDGE - h));
  return {left, top, width: w, height: h};
}

function ChromeButton({label, onPress, children, data}: {label: string; onPress: () => void; children: ReactNode; data: string}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onPress}
      data-video-player-action={data}
      className="docs-press flex h-32 w-32 items-center justify-center rounded-lg text-white/90 outline-none transition-colors hover:bg-white/15 hover:text-white focus-visible:ring-2 focus-visible:ring-white/70"
    >
      {children}
    </button>
  );
}

export function VideoPlayerLayer() {
  const engine = useEngine();
  const {trans} = useTrans();
  const portal = usePortalRoot();
  const videos = engine.host.videos;
  const [request, setRequest] = useState<PlayRequest | null>(null);
  const [rect, setRect] = useState<Box | null>(null);
  const [clip, setClip] = useState<Box | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [, setTick] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const close = useCallback(() => {
    setRequest(current => {
      if (current) {
        void engine.client.host('videoFollow', '').catch(() => {});
        if (box.current && document.fullscreenElement === box.current) void document.exitFullscreen().catch(() => {});
        if (current.context !== 'show') engine.focus();
      }
      return null;
    });
  }, [engine]);

  useEffect(() => {
    const offPlay = engine.store.subscribe('media:play', () => {
      const next = engine.store.get('media:play')?.[0] as PlayRequest | undefined;
      if (!next || !videos?.player(next.url)) return;
      setRequest(next);
      setRect(next.rect);
      setClip(next.clip ?? null);
    });
    const offRect = engine.store.subscribe('media:rect', () => {
      const next = engine.store.get('media:rect')?.[0] as {id: string; rect: Box | null; clip?: Box | null} | undefined;
      if (!next) return;
      if (!next.rect) {
        close();
        return;
      }
      setRect(next.rect);
      if (next.clip !== undefined) setClip(next.clip);
    });
    const offStop = engine.store.subscribe('media:stop', close);
    const onFullscreen = () => setFullscreen(!!box.current && document.fullscreenElement === box.current);
    document.addEventListener('fullscreenchange', onFullscreen);
    return () => {
      offPlay();
      offRect();
      offStop();
      document.removeEventListener('fullscreenchange', onFullscreen);
    };
  }, [engine, videos, close]);

  useEffect(() => {
    if (!request) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      }
    };
    const onPointer = (event: PointerEvent) => {
      if (box.current && !box.current.contains(event.target as Node) && document.fullscreenElement !== box.current) close();
    };
    const onResize = () => setTick(tick => tick + 1);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', onPointer, true);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerdown', onPointer, true);
      window.removeEventListener('resize', onResize);
    };
  }, [request, close]);

  useLayoutEffect(() => {
    if (request && box.current) box.current.focus({preventScroll: true});
  }, [request]);

  useEffect(() => {
    engine.store.set('media:playing', request?.url ?? null);
  }, [engine, request]);

  const frame = engine.frame()?.getBoundingClientRect();
  const source = request && videos ? videos.player(request.url) : null;
  const ratio = source?.ratio ?? 16 / 9;
  const inline = request?.context === 'edit';
  const placed = request && rect && frame && inline ? inPlace(rect, frame, clip) : null;
  const where = request && rect && frame ? (placed ? placed.style : placement(rect, frame, ratio)) : null;
  const toggleFullscreen = () => {
    if (!box.current) return;
    if (document.fullscreenElement === box.current) void document.exitFullscreen().catch(() => {});
    else void box.current.requestFullscreen().catch(() => {});
  };
  const container = request?.context === 'show' && document.fullscreenElement instanceof HTMLElement ? document.fullscreenElement : (portal ?? document.body);
  const own = request && videos?.renderPlayer && request.provider === STORAGE_VIDEO_PROVIDER ? videos.renderPlayer({url: request.url, title: request.title, onClose: close}) : null;

  return createPortal(
    <AnimatePresence>
      {request && where && (
        <m.div
          key={request.id + request.url}
          ref={box}
          tabIndex={-1}
          role="dialog"
          aria-label={request.title || trans(message('Video'))}
          data-video-player={request.provider}
          data-video-context={request.context}
          data-video-fullscreen={fullscreen ? '' : undefined}
          initial={inline ? {opacity: 0} : {opacity: 0, scale: 0.97}}
          animate={inline ? {opacity: 1} : {opacity: 1, scale: 1}}
          exit={inline ? {opacity: 0} : {opacity: 0, scale: 0.98}}
          transition={{duration: inline ? 0.16 : 0.22, ease: EASE}}
          className={clsx(
            'group fixed z-[60] overflow-hidden bg-black outline-none',
            !inline && 'rounded-xl shadow-[0_24px_64px_rgba(0,0,0,0.38),0_0_0_1px_rgba(255,255,255,0.08)]',
          )}
          style={fullscreen ? undefined : where}
        >
          <div className="absolute inset-0 isolate" data-video-surface>
            {own ??
              (source?.embed && EMBED_URL.test(source.embed) ? (
                <iframe
                  src={source.embed}
                  title={request.title || trans(message('Video'))}
                  className="absolute inset-0 h-full w-full border-0"
                  allow="autoplay; fullscreen; picture-in-picture; encrypted-media; clipboard-write"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                  data-video-frame
                />
              ) : null)}
          </div>
          <div
            className="pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-end bg-gradient-to-b from-black/55 to-transparent p-6 opacity-0 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100"
            style={placed && placed.controlsTop && !fullscreen ? {top: placed.controlsTop} : undefined}
          >
            <div className="pointer-events-auto flex items-center gap-2 rounded-[10px] bg-black/50 p-2 backdrop-blur-md" data-video-player-controls>
              {WEB_URL.test(request.url) && (
                <ChromeButton label={trans(message('Open in a new tab'))} onPress={() => window.open(request.url, '_blank', 'noopener,noreferrer')} data="open">
                  <ExternalLinkIcon size="sm" />
                </ChromeButton>
              )}
              {request.context !== 'show' && (
                <ChromeButton label={trans(fullscreen ? message('Exit full screen') : message('Full screen'))} onPress={toggleFullscreen} data="fullscreen">
                  {fullscreen ? <ExitFullscreenIcon size="sm" /> : <FullscreenIcon size="sm" />}
                </ChromeButton>
              )}
              <ChromeButton label={trans(message('Close'))} onPress={close} data="close">
                <CloseIcon size="sm" />
              </ChromeButton>
            </div>
          </div>
        </m.div>
      )}
    </AnimatePresence>,
    container,
  );
}
