import {ComponentPropsWithoutRef, CSSProperties, forwardRef} from 'react';
import clsx from 'clsx';
import {MENU_PANEL_PADDING, MENU_PANEL_RADIUS, MENU_PANEL_SURFACE} from './menu-geometry';
import {mergeRefs} from '../utils';
import {useScrollFade} from './use-scroll-fade';

export interface PopoverSurfaceProps extends ComponentPropsWithoutRef<'div'> {
  width?: number | string;
  maxHeight?: CSSProperties['maxHeight'];
}

export const PopoverSurface = forwardRef<HTMLDivElement, PopoverSurfaceProps>(function PopoverSurface(
  {width, maxHeight = 'min(70vh, 640px, var(--docs-available-height, 100vh))', role = 'menu', className, style, children, ...props},
  ref,
) {
  const fade = useScrollFade<HTMLDivElement>();
  return (
    <div
      ref={mergeRefs(ref, fade)}
      role={role}
      {...props}
      className={clsx(
        'docs-menu-panel docs-scrollbar docs-scroll-fade overflow-y-auto overflow-x-hidden',
        MENU_PANEL_SURFACE,
        MENU_PANEL_RADIUS,
        MENU_PANEL_PADDING,
        className,
      )}
      style={{width, maxHeight, ...style}}
    >
      {children}
    </div>
  );
});

export const POPOVER_MOTION = {
  initial: {opacity: 0, scale: 0.98, y: 4},
  animate: {opacity: 1, scale: 1, y: 0},
  exit: {opacity: 0, scale: 0.98, y: 4},
  transition: {duration: 0.12, ease: 'easeOut'},
} as const;
