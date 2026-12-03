import {ComponentPropsWithoutRef, createContext, forwardRef, ReactNode, useContext, useId} from 'react';
import clsx from 'clsx';
import type {ToggleSize} from './checkbox';

const RING: Record<ToggleSize, string> = {xs: 'h-12 w-12', sm: 'h-16 w-16', md: 'h-20 w-20'};
const DOT: Record<ToggleSize, string> = {xs: 'h-5 w-5', sm: 'h-8 w-8', md: 'h-10 w-10'};
const LABEL: Record<ToggleSize, string> = {xs: 'text-xs', sm: 'text-sm', md: 'text-base'};

interface GroupValue {
  size?: ToggleSize;
  name?: string;
  disabled?: boolean;
}

const RadioGroupContext = createContext<GroupValue>({});

export interface RadioProps extends Omit<ComponentPropsWithoutRef<'input'>, 'size' | 'type'> {
  size?: ToggleSize;
  invalid?: boolean;
  children?: ReactNode;
}

export const Radio = forwardRef<HTMLInputElement, RadioProps>(function Radio({size, invalid, disabled, name, className, children, ...props}, ref) {
  const group = useContext(RadioGroupContext);
  const resolvedSize = size ?? group.size ?? 'md';
  const off = disabled ?? group.disabled;
  return (
    <label className={clsx('inline-flex select-none items-center gap-8', LABEL[resolvedSize], off ? 'cursor-default text-disabled' : 'cursor-pointer', className)}>
      <span className="relative inline-flex flex-shrink-0">
        <input
          ref={ref}
          type="radio"
          name={name ?? group.name}
          disabled={off}
          aria-invalid={invalid || undefined}
          {...props}
          className="peer absolute inset-0 m-0 cursor-[inherit] appearance-none opacity-0"
        />
        <span
          aria-hidden
          className={clsx(
            'flex items-center justify-center rounded-full border-2 transition-colors duration-150 peer-focus-visible:ring-2 peer-focus-visible:ring-primary/40',
            '[&>span]:scale-0 [&>span]:transition-transform [&>span]:duration-150 peer-checked:[&>span]:scale-100',
            RING[resolvedSize],
            off ? 'border-disabled-fg' : invalid ? 'border-danger' : 'border-text-muted peer-checked:border-primary peer-checked:peer-hover:border-primary-dark',
          )}
        >
          <span className={clsx('rounded-full', DOT[resolvedSize], off ? 'bg-disabled-fg' : 'bg-primary')} />
        </span>
      </span>
      {children}
    </label>
  );
});

export interface RadioGroupProps {
  label?: ReactNode;
  orientation?: 'horizontal' | 'vertical';
  size?: ToggleSize;
  name?: string;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}

export function RadioGroup({label, orientation = 'horizontal', size, name, disabled, className, children}: RadioGroupProps) {
  const labelId = useId();
  const ownName = useId();
  return (
    <RadioGroupContext.Provider value={{size, name: name ?? ownName, disabled}}>
      <div role="radiogroup" aria-labelledby={label ? labelId : undefined} className={className}>
        {label && (
          <div id={labelId} className={clsx('mb-8 text-sm', disabled && 'text-disabled')}>
            {label}
          </div>
        )}
        <div className={clsx('flex', orientation === 'vertical' ? 'flex-col items-start gap-10' : 'flex-wrap items-center gap-16')}>{children}</div>
      </div>
    </RadioGroupContext.Provider>
  );
}
