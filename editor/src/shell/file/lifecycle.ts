import type {EngineHandle} from '../../engine/engine-context';
import {openEngineDialog} from '../engine-dialog';
import type {SaveState} from '../save-status';
import {type FileSession, fileSession} from './engine-io';

async function askOpenPassword(engine: EngineHandle, retry: boolean) {
  const {OpenPasswordDialog} = await import('./open-password-dialog');
  const password = await openEngineDialog<{retry: boolean}, string | null>(engine, OpenPasswordDialog, {retry});
  if (password) void engine.client.host('fileOpenWithPassword', password);
  else if (engine.host.navigation.openHome) engine.host.navigation.openHome();
  else window.history.back();
}

export interface FileEvent {
  type: string;
  [field: string]: unknown;
}

interface FileLifecycle {
  ready: (session: Promise<FileSession>) => void;
  error: (event: FileEvent) => void;
  print: () => void;
  saveState?: (state: SaveState) => void;
  other?: (event: FileEvent) => void;
}

export function attachFileLifecycle(engine: EngineHandle, lifecycle: FileLifecycle) {
  let passwordAsked = false;
  const off = engine.client.onLifecycle(raw => {
    const event = raw as unknown as FileEvent;
    if (event.type === 'file:password-required') {
      void askOpenPassword(engine, !!event.warning || passwordAsked);
      passwordAsked = true;
      return;
    }
    if (event.type === 'ready') {
      if ((engine.store.get('docs:save-state')?.[0] as SaveState | undefined)?.disconnected) {
        engine.store.set('docs:save-state', {modified: false, canSave: false, saving: false, disconnected: false} satisfies SaveState);
      }
      lifecycle.ready(
        fileSession(engine).then(session => {
          engine.store.set('docs:session', session);
          return session;
        }),
      );
    } else if (event.type === 'file:error') {
      lifecycle.error(event);
    } else if (event.type === 'file:save-state') {
      const state = event as unknown as SaveState;
      engine.store.set('docs:save-state', state);
      if (!state.modified && !state.saving) engine.store.set('docs:save-failed', false);
      lifecycle.saveState?.(state);
    } else {
      lifecycle.other?.(event);
    }
  });

  const offPrint = engine.store.subscribe('asc_onPrint', () => lifecycle.print());

  const guardLeave = (event: BeforeUnloadEvent) => {
    const state = engine.store.get('docs:save-state')?.[0] as SaveState | undefined;
    if (!state?.modified) return;
    event.preventDefault();
    event.returnValue = '';
  };
  window.addEventListener('beforeunload', guardLeave);

  return () => {
    off();
    offPrint();
    window.removeEventListener('beforeunload', guardLeave);
  };
}
