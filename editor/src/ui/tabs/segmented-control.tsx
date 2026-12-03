import {KeyboardEvent, ReactNode, useRef} from 'react';
import clsx from 'clsx';
import {useIndicator} from './use-indicator';

type SegmentedControlSize = 'sm' | 'md' | 'lg';

export interface SegmentedControlOption<T extends string | number> {
  value: T;
  label: ReactNode;
  disabled?: boolean;
  'aria-label'?: string;
}

export interface SegmentedControlProps<T extends string | number> {
  options: readonly SegmentedControlOption<T>[];
  value: T | null;
  onChange: (value: T) => void;
  size?: SegmentedControlSize;
  outlined?: boolean;
  fullWidth?: boolean;
  disabled?: boolean;
  className?: string;
  'aria-label'?: string;
}

const RAIL: Record<SegmentedControlSize, string> = {sm: 'h-30 gap-6', md: 'h-34 gap-8', lg: 'h-44 gap-12'};
const OPTION: Record<SegmentedControlSize, string> = {
  sm: 'h-20 px-6 text-xs',
  md: 'h-24 px-8 text-sm',
  lg: 'h-36 px-12 text-base',
};

export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  size = 'md',
  outlined = true,
  fullWidth,
  disabled,
  className,
  'aria-label': ariaLabel,
}: SegmentedControlProps<T>) {
  const rail = useRef<HTMLDivElement>(null);
  const indicator = useIndicator(rail, value);

  const onKeyDown = (event: KeyboardEvent) => {
    if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    const enabled = options.filter(option => !option.disabled);
    const index = enabled.findIndex(option => option.value === value);
    const forward = event.key === 'ArrowRight' || event.key === 'ArrowDown';
    const next = enabled[(index + (forward ? 1 : -1) + enabled.length) % enabled.length];
    if (!next) return;
    onChange(next.value);
    rail.current?.querySelector<HTMLElement>(`[data-value="${CSS.escape(String(next.value))}"]`)?.focus();
  };

  return (
    <div
      ref={rail}
      role="radiogroup"
      aria-label={ariaLabel}
      aria-disabled={disabled || undefined}
      onKeyDown={onKeyDown}
      className={clsx(
        'relative isolate items-center rounded-full p-4',
        RAIL[size],
        outlined && 'border border-divider',
        fullWidth ? 'flex w-full' : 'inline-flex',
        disabled && 'pointer-events-none opacity-50',
        className,
      )}
    >
      {indicator && (
        <span
          aria-hidden
          className="pointer-events-none absolute left-0 top-0 -z-10 rounded-full bg-chip transition-[transform,width] duration-100 ease-[cubic-bezier(0.17,0.67,0.45,1)] motion-reduce:transition-none dark:bg-white/[0.12]"
          style={indicator}
        />
      )}
      {options.map(option => {
        const active = option.value === value;
        return (
          <button
            key={String(option.value)}
            type="button"
            role="radio"
            data-value={String(option.value)}
            data-active={active}
            aria-checked={active}
            aria-label={option['aria-label']}
            tabIndex={active || (value === null && option === options[0]) ? 0 : -1}
            disabled={option.disabled || disabled}
            onClick={() => onChange(option.value)}
            className={clsx(
              'relative flex items-center justify-center gap-6 whitespace-nowrap rounded-full font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary/40 disabled:text-disabled',
              OPTION[size],
              fullWidth && 'flex-1',
              active ? 'text-main' : 'text-muted hover:text-main',
              active && !indicator && 'bg-chip dark:bg-white/[0.12]',
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
