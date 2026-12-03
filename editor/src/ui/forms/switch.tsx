import {ComponentPropsWithoutRef, forwardRef, ReactNode} from 'react';
import clsx from 'clsx';

type SwitchSize = 'xs' | 'sm' | 'md';

const LABEL: Record<SwitchSize, string> = {xs: 'text-xs', sm: 'text-sm', md: 'text-sm'};

export interface SwitchProps extends Omit<ComponentPropsWithoutRef<'input'>, 'size' | 'type'> {
  size?: SwitchSize;
  invalid?: boolean;
  children?: ReactNode;
}

export const Switch = forwardRef<HTMLInputElement, SwitchProps>(function Switch({size = 'sm', invalid, disabled, className, children, ...props}, ref) {
  return (
    <div className={clsx('relative isolate', className)}>
      <label className="docs-switch gap-12" data-size={size} data-invalid={invalid || undefined} data-disabled={disabled || undefined}>
        <input ref={ref} type="checkbox" role="switch" disabled={disabled} aria-invalid={invalid || undefined} {...props} className="peer sr-only" />
        <span className="docs-switch-track" aria-hidden>
          <span className="docs-switch-thumb">
            <span className="docs-switch-fill" />
            <span className="docs-switch-check">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 6 9 17l-5-5" />
              </svg>
            </span>
          </span>
        </span>
        {children && <span className={clsx(LABEL[size], invalid && 'text-danger', disabled && 'text-disabled')}>{children}</span>}
      </label>
    </div>
  );
});
