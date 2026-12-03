import {useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {usePortalRoot} from '../../../ui';
import {useEngine} from '../../../engine/engine-context';
import {lazyComponent} from '../../../shell/deferred';
import type {FilterSnapshot} from './filter-popup';

export const FilterPopup = lazyComponent(() => import('./filter-popup').then(module => module.FilterPopup));

const REOPEN_GUARD_MS = 400;

export function FilterPopupHost() {
  const engine = useEngine();
  const portal = usePortalRoot();
  const [snapshot, setSnapshot] = useState<FilterSnapshot | null>(null);
  const closed = useRef<{cellId: string; at: number} | null>(null);
  const current = useRef<FilterSnapshot | null>(null);
  current.current = snapshot;

  useEffect(() => {
    const close = (applied?: boolean) => {
      const open = current.current;
      if (!open) return;
      closed.current = {cellId: open.cellId, at: Date.now()};
      setSnapshot(null);
      if (!applied) void engine.client.host('cellFilterClose');
    };
    const off = engine.store.subscribe('cell:filter', () => {
      const next = engine.store.get('cell:filter')?.[0] as FilterSnapshot | undefined;
      if (!next) return;
      const recent = closed.current;
      if (recent && recent.cellId === next.cellId && Date.now() - recent.at < REOPEN_GUARD_MS) {
        closed.current = null;
        void engine.client.host('cellFilterClose');
        engine.focus();
        return;
      }
      setSnapshot(next);
    });
    const offPointer = engine.client.onLifecycle(raw => {
      if (raw.type === 'pointerdown') close();
    });
    const offSelection = engine.store.subscribe('asc_onSelectionChanged', () => close());
    const offEscape = engine.store.subscribe('cell:filter-escape', () => close());
    return () => {
      off();
      offPointer();
      offSelection();
      offEscape();
    };
  }, [engine]);

  if (!snapshot) return null;
  const onClose = (applied?: boolean) => {
    closed.current = {cellId: snapshot.cellId, at: Date.now()};
    setSnapshot(null);
    if (!applied) {
      void engine.client.host('cellFilterClose');
      engine.focus();
    }
  };
  return createPortal(<FilterPopup key={`${snapshot.cellId}-${snapshot.values.length}`} snapshot={snapshot} onClose={onClose} />, portal ?? document.body);
}
