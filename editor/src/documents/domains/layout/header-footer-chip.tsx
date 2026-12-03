import {forwardRef, ReactNode, RefObject, useLayoutEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import clsx from 'clsx';
import {ChevronDownIcon} from '@drime-docs/icons';
import {message, Trans} from '../../../i18n';
import {DialogTrigger} from '../../../ui';
import {cmd, MenuNode, sep} from '../../../commands/command';
import {useEngine, useEngineValue} from '../../../engine/engine-context';
import {MenuRows} from '../../../shell/menus/menu-rows';
import {OfficePopoverSurface} from '../../../shell/toolbar/office-popover-surface';
import {keepsMoving, liveScroll, readMotion, ScrollMotion} from '../context/pill-place';
import {chipSpot, ChipKind, HeaderFooterAnchor, readChipAnchor} from './chip-place';
import {useLayout} from './state';

const CHIP_EVENT = 'docs:hf-chip';
const MOTION_EVENT = 'docs:scroll-motion';
const MENU_MIN_WIDTH = 220;
const MENU_OFFSET = 6;

const CHIP = clsx(
  'flex h-24 items-center gap-4 whitespace-nowrap rounded-[6px] border border-chip bg-chip pl-8 pr-6 text-[13px] font-medium leading-none text-main outline-none',
  'transition-[filter] duration-150 motion-reduce:transition-none hover:brightness-[.96] dark:hover:brightness-[1.15] focus-visible:ring-2 focus-visible:ring-primary/40',
);

type ChipSummary = Pick<HeaderFooterAnchor, 'kind' | 'first' | 'even' | 'section' | 'repeated'>;

const summaryOf = (anchor: HeaderFooterAnchor | null): ChipSummary | null =>
  anchor && {kind: anchor.kind, first: anchor.first, even: anchor.even, section: anchor.section, repeated: anchor.repeated};

const sameSummary = (a: ChipSummary | null, b: ChipSummary | null) => JSON.stringify(a) === JSON.stringify(b);

function menuFor(kind: ChipKind): MenuNode[] {
  const header = kind === 'header';
  return [
    cmd(header ? 'layout.edit-header' : 'layout.edit-footer', {label: message('Edit')}),
    cmd('layout.page-numbering', {label: message('Page numbering settings')}),
    cmd(header ? 'layout.remove-header' : 'layout.remove-footer', {label: message('Remove')}),
    sep,
    cmd('layout.different-first-page'),
    cmd('layout.different-odd-even'),
    sep,
    cmd('layout.close-header-footer'),
  ];
}

function ChipLabel({chip, evenOdd}: {chip: ChipSummary; evenOdd: boolean}) {
  const parts: ReactNode[] = [chip.kind === 'header' ? <Trans key="kind" message="Header" /> : <Trans key="kind" message="Footer" />];
  if (chip.first) parts.push(<Trans key="page" message="First page" />);
  else if (evenOdd) parts.push(chip.even ? <Trans key="page" message="Even page" /> : <Trans key="page" message="Odd page" />);
  if (chip.section > 0) parts.push(<Trans key="section" message="Section :number" values={{number: chip.section}} />);
  return (
    <span className="flex items-center gap-4">
      {parts.map((part, index) => (
        <span key={index} className="flex items-center gap-4">
          {index > 0 && <span className="text-muted">·</span>}
          {part}
        </span>
      ))}
      {chip.repeated && (
        <span className="text-muted">
          · <Trans message="Same as previous" />
        </span>
      )}
    </span>
  );
}

const ChipButton = forwardRef<HTMLButtonElement, {chip: ChipSummary; evenOdd: boolean; open: boolean}>(function ChipButton({chip, evenOdd, open, ...rest}, ref) {
  return (
    <button {...rest} ref={ref} type="button" aria-haspopup="menu" aria-expanded={open} data-docs-hf-chip-button className={clsx(CHIP, open && 'brightness-[.96] dark:brightness-[1.15]')}>
      <ChipLabel chip={chip} evenOdd={evenOdd} />
      <ChevronDownIcon size="xs" className={clsx('flex-shrink-0 text-muted transition-transform duration-200 motion-reduce:transition-none', open && 'rotate-180')} />
    </button>
  );
});

function useChipPlacement(ref: RefObject<HTMLDivElement>, visible: boolean) {
  const engine = useEngine();
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || !visible) return;
    let anchor = readChipAnchor(engine.store.get(CHIP_EVENT)?.[0]);
    const firstMotion = engine.store.get(MOTION_EVENT)?.[0];
    let motion = readMotion(firstMotion);
    let garbled = firstMotion != null && !motion;
    let prior: ScrollMotion | null = null;
    let seen: number[] = [];
    let frame = 0;
    const place = (time: number) => {
      frame = 0;
      const now = performance.timeOrigin + time;
      const host = engine.frame()?.getBoundingClientRect();
      const scroll = anchor ? liveScroll(motion, prior, anchor.time, now, seen) : null;
      seen = [...seen.slice(-3), now];
      const spot = host && anchor && !garbled ? chipSpot(anchor, host, element.offsetWidth, element.offsetHeight, scroll) : null;
      if (spot) {
        element.style.transform = `translate3d(${Math.round(spot.x)}px, ${Math.round(spot.y)}px, 0)`;
        element.style.visibility = '';
      } else {
        element.style.visibility = 'hidden';
      }
      if (keepsMoving(motion, prior)) schedule();
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(place);
    };
    const offAnchor = engine.store.subscribe(CHIP_EVENT, () => {
      anchor = readChipAnchor(engine.store.get(CHIP_EVENT)?.[0]);
      schedule();
    });
    const offMotion = engine.store.subscribe(MOTION_EVENT, () => {
      const raw = engine.store.get(MOTION_EVENT)?.[0];
      const next = readMotion(raw);
      garbled = raw != null && !next;
      if (motion && next && next.time !== motion.time) prior = motion;
      motion = next;
      schedule();
    });
    const observer = new ResizeObserver(schedule);
    const iframe = engine.frame();
    if (iframe) observer.observe(iframe);
    observer.observe(element);
    window.addEventListener('resize', schedule);
    place(performance.now());
    return () => {
      cancelAnimationFrame(frame);
      offAnchor();
      offMotion();
      observer.disconnect();
      window.removeEventListener('resize', schedule);
    };
  }, [engine, ref, visible]);
}

export function HeaderFooterChip() {
  const engine = useEngine();
  const chip = useEngineValue(CHIP_EVENT, args => summaryOf(readChipAnchor(args[0])), null, sameSummary);
  const evenOdd = useLayout(state => !!state.header?.differentEvenOdd);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useChipPlacement(ref, !!chip);

  if (!chip) return null;

  const toggle = (next: boolean) => {
    setOpen(next);
    if (!next) engine.focus();
  };

  return createPortal(
    <div ref={ref} className="fixed left-0 top-0 z-[14]" style={{visibility: 'hidden'}} data-docs-hf-chip={chip.kind} onMouseDown={event => event.preventDefault()}>
      <DialogTrigger type="popover" placement="bottom-end" offset={MENU_OFFSET} isOpen={open} onOpenChange={toggle} returnFocusToTrigger={false}>
        <ChipButton chip={chip} evenOdd={evenOdd} open={open} />
        <OfficePopoverSurface minWidth={MENU_MIN_WIDTH}>
          <MenuRows nodes={menuFor(chip.kind)} close={() => toggle(false)} />
        </OfficePopoverSurface>
      </DialogTrigger>
    </div>,
    document.body,
  );
}
