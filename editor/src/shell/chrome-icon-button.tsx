import {ButtonHTMLAttributes, forwardRef, ReactNode} from 'react';
import clsx from 'clsx';
import type {Placement} from '@floating-ui/react';
import {Tooltip} from '../ui';

type Size = 'xs' | 'sm' | 'md';

const SIZES: Record<Size, string> = {
  xs: 'h-30 min-w-30',
  sm: 'h-34 min-w-34',
  md: 'h-[38px] min-w-[38px]',
};

interface ChromeIconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: ReactNode;
  ariaLabel?: string;
  size?: Size;
  active?: boolean;
  tooltipPlacement?: Placement;
}

export const ChromeIconButton = forwardRef<HTMLButtonElement, ChromeIconButtonProps>(function ChromeIconButton(
  {label, ariaLabel, size = 'md', active, tooltipPlacement = 'bottom', className, children, ...rest},
  ref,
) {
  return (
    <Tooltip label={label} placement={tooltipPlacement}>
      <button
        ref={ref}
        type="button"
        aria-label={ariaLabel ?? (typeof label === 'string' ? label : undefined)}
        aria-pressed={active}
        className={clsx(
          'docs-press inline-flex flex-shrink-0 select-none items-center justify-center gap-6 rounded-xl px-6 outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:pointer-events-none disabled:opacity-40',
          SIZES[size],
          active ? 'bg-selected text-main' : 'text-main hover:bg-hover',
          className,
        )}
        {...rest}
      >
        {children}
      </button>
    </Tooltip>
  );
});
