import {type ReactNode, type RefObject, useEffect, useRef, useState} from 'react';
import clsx from 'clsx';
import {AnimatePresence, m} from 'framer-motion';
import {ChevronLeftIcon, ChevronRightIcon, CloseIcon, EraserToolIcon, HighlighterIcon, MonitorIcon, PenIcon, PlayIcon, ReplayIcon} from '@drime-docs/icons';
import {message, type MessageDescriptor, Trans, useTrans} from '../i18n';
import {Button, Tooltip} from '../ui';
import {useEngine, useEngineValue} from '../engine/engine-context';
import {OptionRow} from '../shell/menus/option-row';
import {ToolDropdown} from '../shell/toolbar/toolbar-kit';
import {ColorSwatch} from '../shell/color/color-swatch';
import {usePhone} from '../shell/responsive';
import {openPresenter} from './domains/motion/presenter-open';
import {LaserIcon} from './domains/motion/icons';

interface Showing {
  slide: number;
  count: number;
}

type Tool = 'none' | 'laser' | 'pen' | 'highlighter' | 'eraser';
type Screen = 'none' | 'black' | 'white';

const IDLE_MS = 2400;
const INKS = ['#ff3131', '#ffde59', '#00bf63', '#38b6ff', '#8c52ff', '#ff66c4', '#ffffff', '#000000'];
const EASE = [0.22, 1, 0.36, 1] as const;
const LASER = 'radial-gradient(circle, #fff 0 18%, #ff3b4e 30%, rgb(255 59 78 / 0.55) 55%, rgb(255 59 78 / 0) 72%)';
const LASER_GLOW = '0 0 18px 6px rgb(255 59 78 / 0.45)';

function LaserLayer({onStep}: {onStep: (direction: number) => void}) {
  const dot = useRef<HTMLSpanElement>(null);
  return (
    <div
      className="absolute inset-0 z-20 cursor-none"
      data-show-laser
      onPointerMove={event => {
        const box = event.currentTarget.getBoundingClientRect();
        const element = dot.current;
        if (!element) return;
        element.style.opacity = '1';
        element.style.transform = `translate3d(${event.clientX - box.left - 9}px, ${event.clientY - box.top - 9}px, 0)`;
      }}
      onPointerLeave={() => dot.current && (dot.current.style.opacity = '0')}
      onClick={() => onStep(1)}
      onContextMenu={event => {
        event.preventDefault();
        onStep(-1);
      }}
    >
      <span ref={dot} className="motion-laser pointer-events-none absolute left-0 top-0 h-[18px] w-[18px] rounded-full opacity-0 will-change-transform" style={{background: LASER, boxShadow: LASER_GLOW}} />
    </div>
  );
}

export function PresentButton() {
  const engine = useEngine();
  const {trans} = useTrans();
  const phone = usePhone();
  const ready = useEngineValue('slide:state', args => !!args[0] && (args[0] as {count: number}).count > 0, false);
  const start = (from: 'current' | 'beginning') => void engine.client.host('presentStart', from);
  return (
    <div className="flex h-34 flex-shrink-0 items-stretch overflow-hidden rounded-xl border border-divider bg-paper text-main" data-slides-present>
      <button
        type="button"
        disabled={!ready}
        aria-label={phone ? trans(message('Present')) : undefined}
        className={clsx(
          'docs-press flex items-center gap-6 text-sm font-medium outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/40 disabled:pointer-events-none disabled:opacity-40',
          phone ? 'px-8' : 'pl-10 pr-12',
        )}
        onClick={() => start('current')}
      >
        <PlayIcon size="sm" />
        {!phone && <Trans message="Present" />}
      </button>
      <ToolDropdown label={<Trans message="Presentation options" />} name="present-options" trigger={null} width={240} disabled={!ready} triggerClassName="!h-auto !w-32 !rounded-none">
        {close => (
          <>
            <OptionRow label={<Trans message="From the beginning" />} onSelect={() => (close(), start('beginning'))} />
            <OptionRow label={<Trans message="From the current slide" />} onSelect={() => (close(), start('current'))} />
            <OptionRow label={<Trans message="Presenter view" />} onSelect={() => (close(), void openPresenter(engine))} />
          </>
        )}
      </ToolDropdown>
    </div>
  );
}

function PillButton({label, active, disabled, onClick, children, data}: {label: MessageDescriptor; active?: boolean; disabled?: boolean; onClick: () => void; children: ReactNode; data?: string}) {
  const {trans} = useTrans();
  return (
    <Tooltip label={<Trans {...label} />}>
      <button
        type="button"
        aria-label={trans(label)}
        aria-pressed={active}
        disabled={disabled}
        data-show-control={data}
        className={clsx(
          'docs-press flex h-36 w-36 items-center justify-center rounded-full text-white outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-white/50 disabled:opacity-35',
          active ? 'bg-white/20' : 'hover:bg-white/12',
        )}
        onClick={onClick}
      >
        {children}
      </button>
    </Tooltip>
  );
}

export function SlideshowControls({stage}: {stage: RefObject<HTMLDivElement>}) {
  const {trans} = useTrans();
  const engine = useEngine();
  const phone = usePhone();
  const showing = useEngineValue('slide:show', args => (args[0] as Showing | null | undefined) ?? null, null, (a, b) => a?.slide === b?.slide && a?.count === b?.count);
  const key = useEngineValue('slide:show-key', args => (args[0] ? `${args[0]}:${args[1]}` : null), null);
  const [awake, setAwake] = useState(true);
  const [tool, setTool] = useState<Tool>('none');
  const [ink, setInk] = useState(INKS[0]);
  const [screen, setScreen] = useState<Screen>('none');
  const timer = useRef(0);
  const active = !!showing;
  const ended = !!showing && showing.slide >= showing.count;

  useEffect(() => {
    const element = stage.current;
    if (!active || !element) return;
    if (!document.fullscreenElement) element.requestFullscreen?.().catch(() => {});
    const onChange = () => {
      if (!document.fullscreenElement) void engine.client.host('presentEnd').catch(() => {});
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      if (document.fullscreenElement === element) void document.exitFullscreen().catch(() => {});
      setTool('none');
      setScreen('none');
      engine.focus();
    };
  }, [active, stage, engine]);

  useEffect(() => {
    if (!active) return;
    const wake = () => {
      setAwake(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setAwake(false), IDLE_MS);
    };
    wake();
    window.addEventListener('pointermove', wake);
    const off = engine.client.onLifecycle(message => message.type === 'pointerdown' && wake());
    const moved = engine.store.subscribe('slide:show-pointer', wake);
    return () => {
      window.removeEventListener('pointermove', wake);
      window.clearTimeout(timer.current);
      off();
      moved();
    };
  }, [active, engine]);

  useEffect(() => {
    if (!active) return;
    if (tool === 'pen') void engine.client.host('presentInk', 'pen', {color: ink, size: 1.2, opacity: 100}).catch(() => {});
    else if (tool === 'highlighter') void engine.client.host('presentInk', 'highlighter', {color: ink, size: 6, opacity: 45}).catch(() => {});
    else if (tool === 'eraser') void engine.client.host('presentInk', 'eraser').catch(() => {});
    else void engine.client.host('presentInk', 'none').catch(() => {});
  }, [active, tool, ink, engine]);

  useEffect(() => {
    if (!key) return;
    const name = key.split(':')[0];
    if (name === 'black' || name === 'white') setScreen(current => (current === name ? 'none' : name));
    else setTool(current => (current === name ? 'none' : (name as Tool)));
  }, [key]);

  if (!showing) return null;

  const step = (direction: number) => void engine.client.host('presentStep', direction).catch(() => {});
  const toggle = (next: Tool) => setTool(current => (current === next ? 'none' : next));
  const progress = showing.count ? Math.min(1, (showing.slide + 1) / showing.count) : 0;

  return (
    <>
      {tool === 'laser' && <LaserLayer onStep={step} />}

      <AnimatePresence>
        {screen !== 'none' && (
          <m.button
            key={screen}
            type="button"
            aria-label={trans(message('Back to the slide'))}
            className={clsx('absolute inset-0 z-20 cursor-default', screen === 'black' ? 'bg-black' : 'bg-white')}
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            transition={{duration: 0.25}}
            onClick={() => setScreen('none')}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {ended && (
          <m.div
            key="end"
            className="absolute inset-0 z-20 flex items-center justify-center bg-[radial-gradient(120%_90%_at_50%_0%,#1d2a24_0%,#0b0d0f_60%)]"
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            transition={{duration: 0.35, ease: EASE}}
            data-show-end
          >
            <m.div className="flex flex-col items-center gap-20 text-center text-white" initial={{y: 14, scale: 0.97, opacity: 0}} animate={{y: 0, scale: 1, opacity: 1}} transition={{delay: 0.08, duration: 0.45, ease: EASE}}>
              <span className="flex h-56 w-56 items-center justify-center rounded-2xl bg-white/10 text-primary shadow-[0_0_40px_rgb(var(--docs-primary)/0.35)]">
                <PlayIcon />
              </span>
              <div className="flex flex-col gap-6">
                <span className="text-2xl font-semibold">
                  <Trans message="End of presentation" />
                </span>
                <span className="text-sm text-white/60">
                  <Trans message=":count slides" values={{count: showing.count}} />
                </span>
              </div>
              <div className="flex items-center gap-10">
                <Button variant="outline" color="white" size="sm" className="gap-6" onClick={() => void engine.client.host('presentGoTo', 0).catch(() => {})}>
                  <ReplayIcon size="xs" />
                  <Trans message="Start over" />
                </Button>
                <Button variant="flat" color="primary" size="sm" onClick={() => void engine.client.host('presentEnd').catch(() => {})} data-show-exit>
                  <Trans message="Exit slideshow" />
                </Button>
              </div>
            </m.div>
          </m.div>
        )}
      </AnimatePresence>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-[3px] bg-white/10">
        <div className="h-full origin-left bg-primary transition-transform duration-500 ease-out will-change-transform motion-reduce:transition-none" style={{transform: `scaleX(${progress})`}} />
      </div>

      <AnimatePresence>
        {(awake || tool !== 'none') && !ended && (
          <m.div
            key="pill"
            data-slideshow-controls
            className={clsx(
              'absolute left-1/2 z-30 flex items-center gap-2 border border-white/10 bg-[rgb(18_20_22/0.72)] p-4 text-white shadow-2xl backdrop-blur-xl',
              phone ? 'w-max max-w-[calc(100vw-24px)] flex-wrap justify-center rounded-[22px]' : 'rounded-full',
            )}
            style={{bottom: 'calc(24px + env(safe-area-inset-bottom, 0px))'}}
            initial={{opacity: 0, y: 16, x: '-50%', scale: 0.96}}
            animate={{opacity: 1, y: 0, x: '-50%', scale: 1}}
            exit={{opacity: 0, y: 12, x: '-50%', scale: 0.97}}
            transition={{duration: 0.28, ease: EASE}}
            onMouseDown={event => event.preventDefault()}
          >
            <PillButton label={message('Previous slide')} onClick={() => step(-1)} disabled={showing.slide <= 0} data="previous">
              <ChevronLeftIcon size="sm" />
            </PillButton>
            <span className="min-w-[64px] text-center text-sm font-medium tabular-nums" data-show-counter>
              <Trans message=":current / :total" values={{current: Math.min(showing.slide + 1, showing.count), total: showing.count}} />
            </span>
            <PillButton label={message('Next slide')} onClick={() => step(1)} data="next">
              <ChevronRightIcon size="sm" />
            </PillButton>
            <span className="mx-4 h-20 w-px bg-white/15" />
            <PillButton label={message('Laser pointer (L)')} active={tool === 'laser'} onClick={() => toggle('laser')} data="laser">
              <LaserIcon size="sm" />
            </PillButton>
            <PillButton label={message('Pen (P)')} active={tool === 'pen'} onClick={() => toggle('pen')} data="pen">
              <PenIcon size="sm" />
            </PillButton>
            <PillButton label={message('Highlighter (H)')} active={tool === 'highlighter'} onClick={() => toggle('highlighter')} data="highlighter">
              <HighlighterIcon size="sm" />
            </PillButton>
            <AnimatePresence initial={false}>
              {(tool === 'pen' || tool === 'highlighter' || tool === 'eraser') && (
                <m.span
                  key="inks"
                  className={clsx('flex items-center gap-4 overflow-hidden', phone && 'order-last basis-full justify-center pb-2')}
                  initial={phone ? {opacity: 0} : {width: 0, opacity: 0}}
                  animate={phone ? {opacity: 1} : {width: 'auto', opacity: 1}}
                  exit={phone ? {opacity: 0} : {width: 0, opacity: 0}}
                  transition={{duration: 0.22, ease: EASE}}
                >
                  {!phone && <span className="mx-2 h-20 w-px flex-shrink-0 bg-white/15" />}
                  <span className="dark flex flex-shrink-0 items-center gap-2" data-show-inks>
                    {INKS.map(colour => (
                      <ColorSwatch
                        key={colour}
                        color={colour}
                        size={26}
                        active={ink === colour && tool !== 'eraser'}
                        onPick={() => {
                          setInk(colour);
                          if (tool === 'eraser') setTool('pen');
                        }}
                      />
                    ))}
                  </span>
                  <PillButton label={message('Eraser (E)')} active={tool === 'eraser'} onClick={() => toggle('eraser')} data="eraser">
                    <EraserToolIcon size="sm" />
                  </PillButton>
                  <button type="button" className="docs-press h-28 flex-shrink-0 rounded-full px-10 text-xs font-medium text-white/80 outline-none hover:bg-white/12" onClick={() => void engine.client.host('presentInk', 'clear').catch(() => {})}>
                    <Trans message="Clear" />
                  </button>
                </m.span>
              )}
            </AnimatePresence>
            <span className="mx-4 h-20 w-px bg-white/15" />
            {!phone && (
              <PillButton label={message('Presenter view')} onClick={() => void openPresenter(engine)} data="presenter">
                <MonitorIcon size="sm" />
              </PillButton>
            )}
            <PillButton label={message('End slideshow')} onClick={() => void engine.client.host('presentEnd').catch(() => {})} data="exit">
              <CloseIcon size="sm" />
            </PillButton>
          </m.div>
        )}
      </AnimatePresence>
    </>
  );
}
