import {ComponentPropsWithoutRef, forwardRef, MouseEvent, ReactElement} from 'react';
import clsx from 'clsx';
import {Spinner} from '../feedback/spinner';
import {
  BUTTON_BASE,
  BUTTON_RADIUS,
  BUTTON_SIZE,
  buttonColorClass,
  ButtonColor,
  ButtonSize,
  ButtonVariant,
  LINK_SIZE,
} from './button-style';

export interface ButtonProps extends Omit<ComponentPropsWithoutRef<'button'>, 'color'> {
  variant?: ButtonVariant | null;
  color?: ButtonColor;
  size?: ButtonSize;
  radius?: string | null;
  justify?: string;
  startIcon?: ReactElement | null | false;
  endIcon?: ReactElement | null | false;
  isLoading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'text',
    color = null,
    size = 'sm',
    radius,
    justify = 'justify-center',
    startIcon,
    endIcon,
    isLoading,
    type = 'button',
    className,
    children,
    onClick,
    ...props
  },
  ref,
) {
  const link = variant === 'link';
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (isLoading) event.preventDefault();
    else onClick?.(event);
  };
  return (
    <button
      ref={ref}
      type={type}
      aria-busy={isLoading || undefined}
      aria-disabled={isLoading || undefined}
      {...props}
      onClick={handleClick}
      className={clsx(
        BUTTON_BASE,
        justify,
        'font-medium',
        variant && buttonColorClass(variant, color),
        link ? LINK_SIZE[size] : clsx(BUTTON_SIZE[size], 'docs-press'),
        !link && (radius === undefined ? BUTTON_RADIUS[size] : radius),
        isLoading !== undefined && 'relative',
        className,
      )}
    >
      {isLoading === undefined ? (
        <>
          {startIcon}
          {children}
          {endIcon}
        </>
      ) : (
        <span className={clsx('inline-flex items-center gap-[inherit]', isLoading && 'invisible')}>
          {startIcon}
          {children}
          {endIcon}
        </span>
      )}
      {isLoading && (
        <span className="absolute inset-0 flex items-center justify-center">
          <Spinner size={16} tone="current" />
        </span>
      )}
    </button>
  );
});
