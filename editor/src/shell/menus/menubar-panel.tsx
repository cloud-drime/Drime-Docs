import {ReactNode, RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {VIEWPORT_PADDING} from '../../ui';

const MORPH_MS = 250;
const PANEL_BORDER = 1;
const MIN_HEIGHT = 120;

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface MenubarPanelProps {
  rowRef: RefObject<HTMLElement>;
  open: string | null;
  order: readonly string[];
  children: ReactNode;
}

function fitLeft(row: HTMLElement, left: number, width: number) {
  const rowLeft = row.getBoundingClientRect().left;
  const rightmost = window.innerWidth - VIEWPORT_PADDING - width - PANEL_BORDER * 2 - rowLeft;
  return Math.max(VIEWPORT_PADDING - rowLeft, Math.min(left, rightmost));
}

function availableHeight(row: HTMLElement, top: number) {
  const space = window.innerHeight - row.getBoundingClientRect().top - top - VIEWPORT_PADDING - PANEL_BORDER * 2;
  return Math.max(MIN_HEIGHT, Math.floor(space));
}

export function MenubarPanel({rowRef, open, order, children}: MenubarPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const previous = useRef<string | null>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [visible, setVisible] = useState(false);
  const [morphing, setMorphing] = useState(false);
  const [direction, setDirection] = useState<'left' | 'right' | undefined>();

  const fitHeight = useCallback((row: HTMLElement, top: number) => {
    panelRef.current?.style.setProperty('--docs-available-height', `${availableHeight(row, top)}px`);
  }, []);

  useLayoutEffect(() => {
    const was = previous.current;
    previous.current = open;
    if (!open) {
      setVisible(false);
      return;
    }
    const row = rowRef.current;
    const own = row?.querySelector<HTMLElement>(`[data-menubar-trigger="${open}"]`);
    const trigger = own && own.offsetParent ? own : row?.querySelector<HTMLElement>('[data-menubar-more]');
    if (!row || !trigger) return;
    const rowBox = row.getBoundingClientRect();
    const triggerBox = trigger.getBoundingClientRect();
    const top = triggerBox.bottom - rowBox.top + 6;
    fitHeight(row, top);
    const width = contentRef.current?.offsetWidth ?? 0;
    const next = {
      left: fitLeft(row, triggerBox.left - rowBox.left, width),
      top,
      width,
      height: contentRef.current?.offsetHeight ?? 0,
    };
    if (!was) {
      setDirection(undefined);
      panelRef.current?.setAttribute('data-instant', 'true');
      setBox(next);
      const frame = requestAnimationFrame(() => {
        panelRef.current?.removeAttribute('data-instant');
        setVisible(true);
      });
      return () => cancelAnimationFrame(frame);
    }
    if (was !== open) {
      setDirection(order.indexOf(open) > order.indexOf(was) ? 'right' : 'left');
      setBox(current => ({...next, width: next.width || current?.width || 0, height: next.height || current?.height || 0}));
      setMorphing(true);
      const timer = window.setTimeout(() => setMorphing(false), MORPH_MS);
      return () => window.clearTimeout(timer);
    }
  }, [open, order, rowRef, fitHeight]);

  useEffect(() => {
    const content = contentRef.current;
    if (!content) return;
    const observer = new ResizeObserver(([entry]) => {
      const {width, height} = entry?.contentRect ?? {width: 0, height: 0};
      const row = rowRef.current;
      if (!width || !height || !row) return;
      setBox(current => (current ? {...current, left: fitLeft(row, current.left, width), width, height} : current));
    });
    observer.observe(content);
    return () => observer.disconnect();
  }, [rowRef]);

  useEffect(() => {
    if (!open || !box) return;
    const refit = () => {
      const row = rowRef.current;
      if (!row) return;
      fitHeight(row, box.top);
      setBox(current => (current ? {...current, left: fitLeft(row, current.left, current.width)} : current));
    };
    window.addEventListener('resize', refit);
    return () => window.removeEventListener('resize', refit);
  }, [open, box, rowRef, fitHeight]);

  return (
    <div
      ref={panelRef}
      aria-hidden={!open}
      data-state={open && visible ? 'open' : 'closed'}
      data-morphing={morphing || undefined}
      className="docs-menubar-panel absolute z-50 box-content rounded-2xl border border-divider bg-paper shadow-lg"
      style={{left: box?.left ?? 0, top: box?.top ?? 38, width: box?.width ?? 0, height: box?.height ?? 0}}
    >
      <div ref={contentRef} className="absolute left-0 top-0 w-max">
        {open && (
          <div key={open} className="docs-menubar-content" data-direction={direction}>
            {children}
          </div>
        )}
      </div>
    </div>
  );
}
