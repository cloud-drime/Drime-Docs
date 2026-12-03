import {cloneElement, ComponentPropsWithoutRef, forwardRef, isValidElement, ReactElement} from 'react';
import clsx from 'clsx';
import type {IconSize} from '../icons/svg-icon';
import {
  BUTTON_BASE,
  BUTTON_RADIUS,
  buttonColorClass,
  ButtonColor,
  ButtonSize,
  ButtonVariant,
  ICON_BUTTON_SIZE,
} from './button-style';

const ICON_SIZE: Record<ButtonSize, IconSize> = {'2xs': 'xs', xs: 'xs', sm: 'sm', md: 'md', lg: 'md'};

export interface IconButtonProps extends Omit<ComponentPropsWithoutRef<'button'>, 'color'> {
  variant?: Exclude<ButtonVariant, 'link'> | null;
  color?: ButtonColor;
  size?: ButtonSize;
  iconSize?: IconSize;
  radius?: string;
  children: ReactElement;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  {variant = 'text', color = null, size = 'md', iconSize, radius, type = 'button', className, children, ...props},
  ref,
) {
  const icon = isValidElement<{size?: IconSize}>(children)
    ? cloneElement(children, {size: children.props.size ?? iconSize ?? ICON_SIZE[size]})
    : children;
  return (
    <button
      ref={ref}
      type={type}
      {...props}
      className={clsx(
        BUTTON_BASE,
        'docs-press justify-center',
        variant && buttonColorClass(variant, color),
        ICON_BUTTON_SIZE[size],
        radius ?? BUTTON_RADIUS[size],
        className,
      )}
    >
      {icon}
    </button>
  );
});
