import {forwardRef, memo, type ComponentType, type ReactNode} from 'react';
import type {TablerIcon} from '@tabler/icons-react';

export type IconSize = 'xs' | 'sm' | 'md' | number;

export interface IconProps {
  size?: IconSize;
  className?: string;
  color?: string;
}

export type IconComponent = ComponentType<IconProps>;

const STROKE_WIDTH = 1.5;

const STROKE = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: STROKE_WIDTH,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

const dimension = (size: IconSize) => (typeof size === 'number' ? size : '1em');

const classNameOf = (size: IconSize, className?: string) => [typeof size === 'number' ? null : `icon-${size}`, 'flex-shrink-0', className].filter(Boolean).join(' ');

interface ArtOptions {
  stroked?: boolean;
  viewBox?: string;
}

export function createIcon(name: string, art: ReactNode, {stroked = true, viewBox = '0 0 24 24'}: ArtOptions = {}): IconComponent {
  const Icon = forwardRef<SVGSVGElement, IconProps>(function Icon({size = 'md', className, color}, ref) {
    return (
      <svg
        ref={ref}
        xmlns="http://www.w3.org/2000/svg"
        viewBox={viewBox}
        width={dimension(size)}
        height={dimension(size)}
        className={classNameOf(size, className)}
        style={color ? {color} : undefined}
        aria-hidden
        focusable={false}
        data-icon={name}
      >
        {stroked ? <g {...STROKE}>{art}</g> : art}
      </svg>
    );
  });
  Icon.displayName = `${name}Icon`;
  return memo(Icon);
}

export function fromTabler(Glyph: TablerIcon, name: string): IconComponent {
  const Icon = forwardRef<SVGSVGElement, IconProps>(function Icon({size = 'md', className, color}, ref) {
    return (
      <Glyph
        ref={ref}
        size={dimension(size)}
        stroke={STROKE_WIDTH}
        color={color}
        className={classNameOf(size, className)}
        aria-hidden
        focusable={false}
        data-icon={name}
      />
    );
  });
  Icon.displayName = `${name}Icon`;
  return memo(Icon);
}
