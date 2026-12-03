import React, {useCallback, useEffect, useRef, useState} from 'react';
import clsx from 'clsx';
import {message, useTrans} from '../../i18n';
import {matches, TOUCH_QUERY} from '../responsive';

export const PANEL_WIDTH = 320;
export const MIN_DOCUMENT_WIDTH = 640;
const MAX_PANEL_WIDTH = 640;

const STEP = 16;
const WIDE_STEP = 64;
const DRAG_START = 2;
const STORE = 'docs.panels.width';

type Widths = Record<string, number>;

const fits = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= PANEL_WIDTH && value <= MAX_PANEL_WIDTH;

function readWidths(): Widths {
  const widths: Widths = {};
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORE) ?? '{}');
    if (parsed && typeof parsed === 'object') {
      for (const [id, width] of Object.entries(parsed)) if (fits(width)) widths[id] = Math.round(width);
    }
  } catch {}
  return widths;
}

function writeWidths(widths: Widths) {
  try {
    localStorage.setItem(STORE, JSON.stringify(widths));
  } catch {}
}

export function usePanelWidths() {
  const [widths, setWidths] = useState(readWidths);
  const save = useCallback((id: string, width: number | null) => {
    setWidths(current => {
      if (width === null ? !(id in current) : current[id] === width) return current;
      const next = {...current};
      if (width === null) delete next[id];
      else next[id] = width;
      writeWidths(next);
      return next;
    });
  }, []);
  return {widths, save};
}

function widest(panel: HTMLElement, overlay: boolean): number {
  const width = panel.getBoundingClientRect().width;
  if (overlay) return Math.max(PANEL_WIDTH, Math.min(MAX_PANEL_WIDTH, window.innerWidth - 48));
  const area = panel.closest('.office-panel-row')?.querySelector<HTMLElement>('[data-office-document]');
  const room = area ? area.getBoundingClientRect().width - MIN_DOCUMENT_WIDTH : 0;
  return Math.max(PANEL_WIDTH, Math.min(MAX_PANEL_WIDTH, Math.round(width + Math.max(0, room))));
}

const clamp = (value: number, max: number) => Math.round(Math.min(max, Math.max(PANEL_WIDTH, value)));

export function PanelResizeHandle({width, overlay, onResize}: {width: number; overlay: boolean; onResize: (width: number | null) => void}) {
  const {trans} = useTrans();
  const ref = useRef<HTMLDivElement>(null);
  const stop = useRef<(() => void) | null>(null);
  const [dragging, setDragging] = useState(false);
  const [hidden] = useState(() => matches(TOUCH_QUERY));

  useEffect(() => () => stop.current?.(), []);

  if (hidden) return null;

  const panel = () => ref.current?.parentElement?.querySelector<HTMLElement>('aside') ?? null;

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    const aside = panel();
    if (!aside || event.button !== 0 || !event.isPrimary) return;
    event.preventDefault();
    stop.current?.();
    const handle = event.currentTarget;
    const pointer = event.pointerId;
    const startX = event.clientX;
    const start = aside.getBoundingClientRect().width;
    const max = widest(aside, overlay);
    let next = start;
    let shield: HTMLDivElement | null = null;
    try {
      handle.setPointerCapture(pointer);
    } catch {}

    const move = (moved: PointerEvent) => {
      if (moved.pointerId !== pointer) return;
      if (!shield && Math.abs(moved.clientX - startX) < DRAG_START) return;
      if (!shield) {
        shield = document.createElement('div');
        shield.setAttribute('data-docs-resize-shield', '');
        shield.style.cssText = 'position:fixed;inset:0;z-index:2147483647;cursor:col-resize;user-select:none;touch-action:none';
        document.body.appendChild(shield);
        setDragging(true);
      }
      next = clamp(start + startX - moved.clientX, max);
      aside.style.width = `${next}px`;
    };
    const end = (commit: boolean) => {
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', finish, true);
      window.removeEventListener('pointercancel', finish, true);
      window.removeEventListener('blur', finish);
      handle.removeEventListener('lostpointercapture', finish);
      try {
        if (handle.hasPointerCapture(pointer)) handle.releasePointerCapture(pointer);
      } catch {}
      const dragged = !!shield;
      shield?.remove();
      shield = null;
      stop.current = null;
      setDragging(false);
      if (!dragged) return;
      if (commit) onResize(next);
      else aside.style.width = `${width}px`;
    };
    const finish = () => end(true);

    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', finish, true);
    window.addEventListener('pointercancel', finish, true);
    window.addEventListener('blur', finish);
    handle.addEventListener('lostpointercapture', finish);
    stop.current = () => end(false);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const aside = panel();
    if (!aside) return;
    const step = event.shiftKey ? WIDE_STEP : STEP;
    const current = aside.getBoundingClientRect().width;
    const target =
      event.key === 'ArrowLeft' ? current + step : event.key === 'ArrowRight' ? current - step : event.key === 'Home' ? PANEL_WIDTH : event.key === 'End' ? MAX_PANEL_WIDTH : null;
    if (target === null) return;
    event.preventDefault();
    onResize(clamp(target, widest(aside, overlay)));
  };

  return (
    <div
      ref={ref}
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label={trans(message('Resize the panel'))}
      aria-valuenow={Math.round(width)}
      aria-valuemin={PANEL_WIDTH}
      aria-valuemax={MAX_PANEL_WIDTH}
      data-docs-panel-resize={dragging ? 'dragging' : 'idle'}
      className={clsx(
        'group/resize pointer-events-auto absolute inset-y-0 z-10 w-8 cursor-col-resize touch-none select-none outline-none max-lg:hidden',
        overlay ? '-left-4' : '-left-8',
      )}
      onPointerDown={onPointerDown}
      onDoubleClick={() => onResize(null)}
      onKeyDown={onKeyDown}
    >
      <span
        className={clsx(
          'pointer-events-none absolute inset-0 rounded-full transition-colors duration-150 motion-reduce:transition-none',
          dragging ? 'bg-primary/35' : 'bg-transparent group-hover/resize:bg-primary/30 group-focus-visible/resize:bg-primary/30',
        )}
      />
      <span
        className={clsx(
          'pointer-events-none absolute inset-y-3 left-1/2 w-2 -translate-x-1/2 rounded-full bg-primary transition-opacity duration-150 motion-reduce:transition-none',
          dragging ? 'opacity-100' : 'opacity-0 group-hover/resize:opacity-100 group-focus-visible/resize:opacity-100',
        )}
      />
    </div>
  );
}
