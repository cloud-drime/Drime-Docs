import {KeyboardEvent, ReactNode, useRef} from 'react';
import clsx from 'clsx';
import {useIndicator} from './use-indicator';

type PillTabsSize = 'sm' | 'md';

export interface PillTabItem<K extends string = string> {
  key: K;
  label: ReactNode;
  disabled?: boolean;
}

export interface PillTabsProps<K extends string = string> {
  items: readonly PillTabItem<K>[];
  value: K;
  onChange: (key: K) => void;
  size?: PillTabsSize;
  fullWidth?: boolean;
  wrap?: boolean;
  className?: string;
  'aria-label'?: string;
}

const TAB: Record<PillTabsSize, string> = {md: 'px-12 py-6 text-sm', sm: 'px-10 py-4 text-[13px]'};

export function PillTabs<K extends string = string>({items, value, onChange, size = 'md', fullWidth, wrap, className, 'aria-label': ariaLabel}: PillTabsProps<K>) {
  const rail = useRef<HTMLDivElement>(null);
  const indicator = useIndicator(rail, value);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const enabled = items.filter(item => !item.disabled);
    const index = enabled.findIndex(item => item.key === value);
    const next = enabled[(index + (event.key === 'ArrowRight' ? 1 : -1) + enabled.length) % enabled.length];
    if (!next) return;
    onChange(next.key);
    rail.current?.querySelector<HTMLElement>(`[data-key="${CSS.escape(next.key)}"]`)?.focus();
  };

  return (
    <div
      ref={rail}
      role="tablist"
      aria-label={ariaLabel}
      onKeyDown={onKeyDown}
      className={clsx(
        'relative isolate max-w-full items-center bg-alt p-4 [scrollbar-width:none] dark:bg-white/[0.04]',
        wrap ? 'flex-wrap gap-y-2' : 'overflow-x-auto',
        size === 'sm' ? 'rounded-[14px]' : 'rounded-2xl',
        fullWidth ? 'flex w-full' : 'inline-flex',
        className,
      )}
    >
      {indicator && (
        <span
          aria-hidden
          className="pointer-events-none absolute left-0 top-0 -z-10 rounded-xl border border-divider bg-paper shadow-sm transition-[transform,width] duration-200 ease-out motion-reduce:transition-none dark:border-white/[0.06] dark:bg-white/[0.12]"
          style={indicator}
        />
      )}
      {items.map(item => {
        const active = item.key === value;
        return (
          <button
            key={item.key}
            type="button"
            role="tab"
            data-key={item.key}
            data-active={active}
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            disabled={item.disabled}
            onClick={() => onChange(item.key)}
            className={clsx(
              'relative flex items-center justify-center gap-6 whitespace-nowrap rounded-xl border border-transparent font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-primary/40 disabled:text-disabled',
              TAB[size],
              fullWidth && (wrap ? 'flex-auto' : 'flex-1'),
              active ? 'cursor-default text-main' : 'text-muted hover:text-main',
              active && !indicator && 'border-divider bg-paper shadow-sm dark:bg-white/[0.12]',
            )}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
