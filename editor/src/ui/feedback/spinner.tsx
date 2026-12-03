import {ComponentPropsWithoutRef, forwardRef} from 'react';
import clsx from 'clsx';
import {message, useTrans} from '../../i18n';

export type SpinnerSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | number;

const PIXELS = {xs: 16, sm: 24, md: 32, lg: 48, xl: 64};

export interface SpinnerProps extends Omit<ComponentPropsWithoutRef<'span'>, 'children'> {
  size?: SpinnerSize;
  label?: string;
  tone?: 'primary' | 'current';
}

export const Spinner = forwardRef<HTMLSpanElement, SpinnerProps>(function Spinner({size = 'md', label, tone = 'primary', className, ...props}, ref) {
  const {trans} = useTrans();
  const pixels = typeof size === 'number' ? size : PIXELS[size];
  const width = Math.max(2, Math.round(pixels / 10));
  const radius = (pixels - width) / 2;
  return (
    <span
      ref={ref}
      role="status"
      aria-label={label ?? trans(message('Loading'))}
      {...props}
      className={clsx('inline-flex flex-shrink-0', tone === 'primary' && 'text-primary', className)}
      style={{width: pixels, height: pixels, ...props.style}}
    >
      <svg className="docs-spin" width={pixels} height={pixels} viewBox={`0 0 ${pixels} ${pixels}`} aria-hidden>
        <circle cx={pixels / 2} cy={pixels / 2} r={radius} fill="none" strokeWidth={width} stroke="currentColor" opacity={0.2} />
        <circle
          cx={pixels / 2}
          cy={pixels / 2}
          r={radius}
          fill="none"
          strokeWidth={width}
          strokeLinecap="round"
          strokeDasharray={`${Math.PI * radius * 0.6} ${Math.PI * radius * 2}`}
          stroke="currentColor"
        />
      </svg>
    </span>
  );
});
