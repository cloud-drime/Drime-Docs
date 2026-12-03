import type {SaveStatus} from './save-indicator';
import {useEngineValue} from '../engine/engine-context';

export interface SaveState {
  modified: boolean;
  canSave: boolean;
  saving: boolean;
  disconnected: boolean;
}

const INITIAL: SaveState = {modified: false, canSave: false, saving: false, disconnected: false};

export function useSaveState(): SaveState {
  return useEngineValue('docs:save-state', args => (args[0] as SaveState) ?? INITIAL, INITIAL);
}

export function useDocsSaveStatus(): SaveStatus {
  const state = useSaveState();
  const failed = useEngineValue('docs:save-failed', args => !!args[0], false);
  if (state.disconnected) return 'offline';
  if (failed) return 'error';
  if (state.saving || state.modified) return 'saving';
  return 'saved';
}
