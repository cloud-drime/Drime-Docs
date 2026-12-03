import {ComponentPropsWithoutRef, CSSProperties, forwardRef, ReactNode, useEffect, useRef} from 'react';
import clsx from 'clsx';
import {mergeRefs} from '../utils';

export type ToggleSize = 'xs' | 'sm' | 'md';

const BOX: Record<ToggleSize, string> = {xs: 'h-16 w-16', sm: 'h-20 w-20', md: 'h-24 w-24'};
const LABEL: Record<ToggleSize, string> = {xs: 'text-xs', sm: 'text-sm', md: 'text-sm'};
const CHECK_LENGTH = {'--check-len': 12} as CSSProperties;

export interface CheckboxProps extends Omit<ComponentPropsWithoutRef<'input'>, 'size' | 'type'> {
  size?: ToggleSize;
  isIndeterminate?: boolean;
  invalid?: boolean;
  children?: ReactNode;
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  {size = 'md', isIndeterminate = false, invalid, disabled, checked, className, children, ...props},
  ref,
) {
  const input = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    if (input.current) input.current.indeterminate = isIndeterminate;
  }, [isIndeterminate]);
  const on = !!checked || isIndeterminate;
  const tone = disabled ? 'text-disabled' : invalid ? 'text-danger' : on ? 'text-primary' : 'text-muted';
  return (
    <label className={clsx('inline-flex select-none items-center gap-6', LABEL[size], disabled ? 'cursor-default text-disabled' : 'cursor-pointer', className)}>
      <span className={clsx('relative inline-flex flex-shrink-0', BOX[size])}>
        <input
          ref={mergeRefs(ref, input)}
          type="checkbox"
          checked={!!checked}
          disabled={disabled}
          aria-checked={isIndeterminate ? 'mixed' : undefined}
          aria-invalid={invalid || undefined}
          {...props}
          className="peer absolute inset-0 m-0 cursor-[inherit] appearance-none rounded-md outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/40"
        />
        <svg aria-hidden viewBox="0 0 24 24" className={clsx('pointer-events-none h-full w-full transition-colors duration-150', tone)}>
          <rect x="3.25" y="3.25" width="17.5" height="17.5" rx="5" fill="none" stroke="currentColor" strokeWidth={1.5} className="transition-opacity duration-150" opacity={on ? 0 : 1} />
          <rect x="2.5" y="2.5" width="19" height="19" rx="5.4" fill="currentColor" className="transition-opacity duration-150" opacity={on ? 1 : 0} />
          {isIndeterminate ? (
            <path d="M8 12h8" fill="none" stroke="white" strokeWidth={2} strokeLinecap="round" />
          ) : (
            <path className="docs-draw-path" data-checked={!!checked} style={CHECK_LENGTH} d="M8 12.4 10.9 15.2 16.2 9.6" fill="none" stroke="white" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          )}
        </svg>
      </span>
      {children}
    </label>
  );
});
