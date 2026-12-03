import {useEffect} from 'react';
import {closeDialog, hasOpenDialog, onDialogsCleared} from '../ui';
import type {EngineHandle} from '../engine/engine-context';

export function useEditorDialogs(engine: EngineHandle) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || !hasOpenDialog()) return;
      event.preventDefault();
      closeDialog();
    };
    window.addEventListener('keydown', onKeyDown);
    const stop = onDialogsCleared(() => engine.restoreFocus());
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      stop();
    };
  }, [engine]);
}
