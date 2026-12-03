import {useCallback, useEffect, useState} from 'react';
import {useEngine} from '../engine/engine-context';
import {useEditorMode} from '../commands/command-context';
import {ContextPanel} from '../shell/menus/context-panel';
import {useContextMenuDismiss} from '../shell/menus/context-menu-dismiss';
import {SLIDES_CANVAS_MENU, SLIDES_FILMSTRIP_MENU, SLIDES_OBJECT_MENU, SLIDES_THUMBNAIL_MENU} from './slides-menus';
import {currentSlideObject} from './domains/objects/selection';
import {useExtensionContextNodes, withExtensionNodes} from '../shell/editor-extensions';

interface MenuSnapshot {
  x: number;
  y: number;
  kind: 'thumbnails' | 'main' | 'other';
  slideSelected: boolean;
  slideHidden: boolean;
}

export function SlidesContextMenu() {
  const engine = useEngine();
  const viewing = useEditorMode() === 'view';
  const [menu, setMenu] = useState<MenuSnapshot | null>(null);

  const close = useCallback(() => {
    setMenu(previous => {
      if (previous) {
        engine.focus();
        void engine.client.host('contextClosed').catch(() => {});
      }
      return null;
    });
  }, [engine]);

  useEffect(
    () =>
      engine.store.subscribe('slide:context-menu', () => {
        const snapshot = (engine.store.get('slide:context-menu')?.[0] as MenuSnapshot | null) ?? null;
        setMenu(snapshot && snapshot.kind !== 'other' && !viewing ? snapshot : null);
      }),
    [engine, viewing],
  );

  useContextMenuDismiss(engine, !!menu, close);
  const extensionNodes = useExtensionContextNodes();

  if (!menu) return null;
  const onObject = menu.kind === 'main' && !!currentSlideObject(engine);
  const nodes =
    menu.kind === 'thumbnails'
      ? menu.slideSelected
        ? SLIDES_THUMBNAIL_MENU
        : SLIDES_FILMSTRIP_MENU
      : onObject
        ? SLIDES_OBJECT_MENU
        : SLIDES_CANVAS_MENU;
  return <ContextPanel key={`${menu.x}:${menu.y}:${menu.kind}`} x={menu.x} y={menu.y} nodes={menu.kind === 'main' ? withExtensionNodes(nodes, extensionNodes) : nodes} onClose={close} />;
}
