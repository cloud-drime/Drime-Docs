import {forwardRef, ReactNode} from 'react';
import clsx from 'clsx';
import {MENU_PANEL_PADDING, MENU_PANEL_RADIUS, mergeRefs, useScrollFade} from '../../ui';

const VIEWPORT_GUTTER = 24;

export const OfficePopoverSurface = forwardRef<HTMLDivElement, {width?: number; minWidth?: number; className?: string; children: ReactNode}>(
  function OfficePopoverSurface({width, minWidth, className, children, ...rest}, ref) {
    const fade = useScrollFade<HTMLDivElement>();
    return (
      <div
        ref={mergeRefs(ref, fade)}
        role="menu"
        {...rest}
        className={clsx('docs-scrollbar docs-scroll-fade overflow-y-auto overflow-x-hidden border border-divider bg-paper text-main shadow-xl', MENU_PANEL_RADIUS, MENU_PANEL_PADDING, className)}
        style={{
          width: minWidth ? 'max-content' : width,
          minWidth,
          maxWidth: `calc(100vw - ${VIEWPORT_GUTTER}px)`,
          maxHeight: 'min(70vh, 640px, var(--docs-available-height, 100vh))',
        }}
      >
        {children}
      </div>
    );
  },
);
