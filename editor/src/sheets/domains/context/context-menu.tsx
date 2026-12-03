import {useCallback, useEffect, useState} from 'react';
import {useEngine} from '../../../engine/engine-context';
import {useEditorMode} from '../../../commands/command-context';
import {lazyComponent} from '../../../shell/deferred';
import {useContextMenuDismiss} from '../../../shell/menus/context-menu-dismiss';
import type {CellMenuSnapshot, OpenMenu} from './context-model';

export const CellContextMenu = lazyComponent(() => import('./context-model').then(module => module.CellContextMenu));

export function SheetsContextMenu() {
  const engine = useEngine();
  const mode = useEditorMode();
  const [menu, setMenu] = useState<OpenMenu | null>(null);

  useEffect(() => {
    void engine.client.host('contextMode', mode).catch(() => {});
  }, [engine, mode]);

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
      engine.store.subscribe('cell:context-menu', () => {
        const snapshot = (engine.store.get('cell:context-menu')?.[0] as CellMenuSnapshot | null) ?? null;
        const selection = String(engine.store.get('asc_onSelectionNameChanged')?.[0] ?? '');
        setMenu(snapshot ? {snapshot, selection} : null);
        if (!snapshot) void engine.client.host('contextClosed').catch(() => {});
      }),
    [engine],
  );

  useContextMenuDismiss(engine, !!menu, close);

  return menu ? <CellContextMenu key={`${menu.snapshot.x}:${menu.snapshot.y}:${menu.snapshot.kind}`} menu={menu} onClose={close} /> : null;
}
