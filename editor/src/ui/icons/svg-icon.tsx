import {ComponentType, forwardRef, memo, ReactNode, SVGAttributes} from 'react';
import clsx from 'clsx';

export type IconSize = '2xs' | 'xs' | 'sm' | 'md' | 'lg' | 'xl' | (string & {});

export interface SvgIconProps extends SVGAttributes<SVGSVGElement> {
  size?: IconSize;
  title?: string;
  color?: string;
  children?: ReactNode;
}

const SIZES: Record<string, string> = {
  '2xs': 'icon-2xs',
  xs: 'icon-xs',
  sm: 'icon-sm',
  md: 'icon-md',
  lg: 'icon-lg',
  xl: 'icon-xl',
};

export const SvgIcon = forwardRef<SVGSVGElement, SvgIconProps>(function SvgIcon(
  {size, title, color, className, style, viewBox = '0 0 24 24', width = '1em', height = '1em', children, ...props},
  ref,
) {
  return (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden={title ? undefined : true}
      focusable={false}
      viewBox={viewBox}
      width={width}
      height={height}
      {...props}
      style={color ? {color, ...style} : style}
      className={clsx('inline-block flex-shrink-0 select-none fill-current', size && (SIZES[size] ?? size), className)}
    >
      {title && <title>{title}</title>}
      {children}
    </svg>
  );
});

export function createSvgIcon(artwork: ReactNode, name = '', viewBox?: string): ComponentType<SvgIconProps> {
  const Icon = forwardRef<SVGSVGElement, SvgIconProps>(function Icon(props, ref) {
    return (
      <SvgIcon ref={ref} viewBox={viewBox} {...props} size={props.size ?? 'md'}>
        {artwork}
      </SvgIcon>
    );
  });
  Icon.displayName = `${name}Icon`;
  return memo(Icon);
}
