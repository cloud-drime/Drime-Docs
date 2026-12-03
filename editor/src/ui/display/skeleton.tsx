import clsx from 'clsx';

export interface SkeletonProps {
  variant?: 'text' | 'rect' | 'avatar' | 'icon';
  animation?: 'wave' | 'pulse' | null;
  size?: string;
  radius?: string;
  display?: string;
  className?: string;
}

export function Skeleton({variant = 'text', animation = 'wave', size, radius, display = 'block', className}: SkeletonProps) {
  return (
    <span
      aria-hidden
      className={clsx(
        'relative overflow-hidden bg-fg-base/4',
        display,
        size ?? (variant === 'avatar' ? 'h-32 w-32' : variant === 'icon' ? 'h-24 w-24' : 'h-16 w-full'),
        radius ?? (variant === 'avatar' ? 'rounded-lg' : 'rounded-[10px]'),
        variant === 'text' && 'origin-[0_55%] scale-y-[0.6]',
        variant === 'avatar' && 'flex-shrink-0',
        variant === 'icon' && 'mx-8 flex-shrink-0',
        animation === 'wave' && 'docs-skeleton',
        animation === 'pulse' && 'docs-skeleton-pulse',
        className,
      )}
    />
  );
}
