import {KeyboardEvent, PointerEvent, ReactNode, useEffect, useRef, useState} from 'react';
import clsx from 'clsx';

type SliderSize = 'xs' | 'sm' | 'md';

const TRACK: Record<SliderSize, string> = {xs: 'h-20 rounded-lg', sm: 'h-28 rounded-[10px]', md: 'h-40 rounded-xl'};
const KNOB: Record<SliderSize, string> = {xs: 'inset-y-[4px]', sm: 'inset-y-[5px]', md: 'inset-y-[6px]'};
const STEP_KEYS: Record<string, number> = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10};

export interface SliderProps {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange?: (value: number) => void;
  onChangeEnd?: (value: number) => void;
  label?: ReactNode;
  showValue?: boolean;
  formatValue?: (value: number) => ReactNode;
  size?: SliderSize;
  disabled?: boolean;
  className?: string;
  'aria-label'?: string;
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export function Slider({
  value,
  min = 0,
  max = 100,
  step = 1,
  onChange,
  onChangeEnd,
  label,
  showValue = label != null,
  formatValue = String,
  size = 'md',
  disabled,
  className,
  'aria-label': ariaLabel,
}: SliderProps) {
  const [live, setLive] = useState<number | null>(null);
  const dragging = useRef(false);
  const keyed = useRef(false);
  const latest = useRef(value);
  const span = Math.max(1e-9, max - min);
  const shown = clamp(live ?? value, min, max);
  const percent = ((shown - min) / span) * 100;

  useEffect(() => {
    if (!dragging.current) setLive(null);
  }, [value]);

  const snap = (raw: number) => clamp(Number((Math.round((raw - min) / step) * step + min).toFixed(6)), min, max);

  const update = (next: number) => {
    if (next === latest.current) return;
    latest.current = next;
    setLive(next);
    onChange?.(next);
  };

  const at = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return snap(min + clamp((event.clientX - box.left) / Math.max(1, box.width), 0, 1) * span);
  };

  const grab = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled || event.button > 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.focus({preventScroll: true});
    dragging.current = true;
    latest.current = shown;
    update(at(event));
  };

  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (dragging.current) update(at(event));
  };

  const release = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    dragging.current = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    onChangeEnd?.(latest.current);
  };

  const key = (event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const steps = STEP_KEYS[event.key];
    let next: number | null = null;
    if (steps !== undefined) next = snap(shown + steps * step * (event.shiftKey && Math.abs(steps) === 1 ? 10 : 1));
    else if (event.key === 'Home') next = min;
    else if (event.key === 'End') next = max;
    if (next === null) return;
    event.preventDefault();
    latest.current = shown;
    if (next !== shown) keyed.current = true;
    update(next);
  };

  const commitKey = () => {
    if (!keyed.current) return;
    keyed.current = false;
    onChangeEnd?.(latest.current);
  };

  const text = formatValue(shown);
  return (
    <div className={clsx('flex w-full min-w-0 flex-col gap-6', disabled && 'pointer-events-none opacity-50', className)}>
      {(label || showValue) && (
        <div className="flex min-w-0 items-center justify-between gap-12 text-sm">
          <span className="min-w-0 truncate text-main">{label}</span>
          {showValue && <span className="flex-shrink-0 tabular-nums text-muted">{text}</span>}
        </div>
      )}
      <div
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={ariaLabel ?? (typeof label === 'string' ? label : undefined)}
        aria-orientation="horizontal"
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={shown}
        aria-valuetext={typeof text === 'string' ? text : undefined}
        aria-disabled={disabled || undefined}
        className={clsx(
          'relative w-full cursor-ew-resize touch-none select-none overflow-hidden bg-fg-base/[.09] outline-none dark:bg-fg-base/[.07]',
          'focus-visible:ring-2 focus-visible:ring-fg-base/40 focus-visible:ring-offset-2 focus-visible:ring-offset-paper',
          TRACK[size],
        )}
        onPointerDown={grab}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
        onKeyDown={key}
        onKeyUp={commitKey}
      >
        <div className="pointer-events-none absolute inset-y-0 left-0 bg-fg-base/[.165] dark:bg-fg-base/[.16]" style={{width: `${percent}%`}} />
        <div
          className={clsx('pointer-events-none absolute w-[3px] rounded-full bg-fg-base', KNOB[size])}
          style={{left: `clamp(2px, calc(${percent}% - 1.5px), calc(100% - 5px))`}}
        />
      </div>
    </div>
  );
}
