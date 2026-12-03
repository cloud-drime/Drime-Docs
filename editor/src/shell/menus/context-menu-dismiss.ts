import {useEffect} from 'react';
import type {EngineHandle} from '../../engine/engine-context';

export function useContextMenuDismiss(engine: EngineHandle, open: boolean, close: () => void) {
  useEffect(() => {
    engine.store.set('docs:menu-open', open);
    if (!open) return;
    const onPointerDown = (event: Event) => {
      if (!(event.target as HTMLElement | null)?.closest?.('[data-docs-context-menu], .docs-panel')) close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      close();
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('blur', close);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('blur', close);
    };
  }, [engine, open, close]);
}
