import {useLayoutEffect} from 'react';
import {createPortal} from 'react-dom';
import clsx from 'clsx';
import {MENU_PANEL_PADDING, MENU_PANEL_RADIUS, mergeRefs, useAnchoredPanel, useScrollFade} from '../../ui';
import type {MenuNode} from '../../commands/command';
import {useEngine} from '../../engine/engine-context';
import {MenuRows} from './menu-rows';

const VIEWPORT_MARGIN = 12;

export function ContextPanel({x, y, nodes, ready = true, onClose}: {x: number; y: number; nodes: MenuNode[]; ready?: boolean; onClose: () => void}) {
  const engine = useEngine();
  const {refs, floatingStyles, isPositioned} = useAnchoredPanel({
    placement: 'bottom-start',
    fallbackPlacements: ['top-start', 'bottom-end', 'top-end'],
    padding: VIEWPORT_MARGIN,
  });
  const fade = useScrollFade<HTMLDivElement>();

  useLayoutEffect(() => {
    refs.setPositionReference({
      getBoundingClientRect: () => {
        const frame = engine.frame()?.getBoundingClientRect();
        return new DOMRect((frame?.left ?? 0) + x, (frame?.top ?? 0) + y, 0, 0);
      },
    });
  }, [engine, refs, x, y]);

  if (!nodes.length) return null;
  const shown = isPositioned && ready;

  return createPortal(
    <div
      ref={mergeRefs(refs.setFloating, fade)}
      role="menu"
      data-docs-context-menu
      data-state={shown ? 'open' : undefined}
      className={clsx(
        'docs-panel docs-scrollbar docs-scroll-fade z-popover min-w-[220px] max-w-[400px] overflow-y-auto overflow-x-hidden border border-divider bg-paper shadow-xl',
        MENU_PANEL_RADIUS,
        MENU_PANEL_PADDING,
      )}
      style={{...floatingStyles, visibility: shown ? undefined : 'hidden'}}
      onContextMenu={event => event.preventDefault()}
    >
      <MenuRows nodes={nodes} close={onClose} autoFocus={shown} />
    </div>,
    document.body,
  );
}
