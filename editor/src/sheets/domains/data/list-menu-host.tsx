import {useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {usePortalRoot} from '../../../ui';
import {useEngine} from '../../../engine/engine-context';
import {lazyComponent} from '../../../shell/deferred';
import type {ListMenu} from './list-menu';

export const ListPopover = lazyComponent(() => import('./list-menu').then(module => module.ListPopover));

const REOPEN_GUARD_MS = 350;

export function ListMenuHost() {
  const engine = useEngine();
  const portal = usePortalRoot();
  const [menu, setMenu] = useState<ListMenu | null>(null);
  const open = useRef<ListMenu | null>(null);
  const closedAt = useRef(0);
  open.current = menu;

  useEffect(() => {
    const off = engine.store.subscribe('cell:list-menu', () => {
      const next = engine.store.get('cell:list-menu')?.[0] as ListMenu | undefined;
      if (!next) return;
      if (open.current || Date.now() - closedAt.current < REOPEN_GUARD_MS) {
        closedAt.current = 0;
        setMenu(null);
        engine.focus();
        return;
      }
      setMenu(next);
    });
    const offPointer = engine.client.onLifecycle(raw => {
      if (raw.type !== 'pointerdown' || !open.current) return;
      closedAt.current = Date.now();
      setMenu(null);
    });
    return () => {
      off();
      offPointer();
    };
  }, [engine]);

  if (!menu) return null;
  const onClose = () => {
    closedAt.current = Date.now();
    setMenu(null);
  };
  return createPortal(<ListPopover key={menu.at} menu={menu} onClose={onClose} />, portal ?? document.body);
}
