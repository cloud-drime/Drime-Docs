import {useEffect} from 'react';
import {EngineHandle, useEngine, useEngineValue} from '../../../engine/engine-context';

export interface ViewState {
  rulers: boolean;
  paraMarks: boolean;
  tableGridlines: boolean;
  multipage: boolean;
  spellCheck: boolean;
  ignoreUppercase: boolean;
  ignoreNumbers: boolean;
  darkDocument: boolean;
}

const VIEW_DEFAULTS: ViewState = {
  rulers: false,
  paraMarks: false,
  tableGridlines: true,
  multipage: false,
  spellCheck: true,
  ignoreUppercase: true,
  ignoreNumbers: true,
  darkDocument: false,
};

export function useViewFlag<K extends keyof ViewState>(key: K): boolean {
  return useEngineValue('docs:view', args => (args[0] as ViewState)[key], VIEW_DEFAULTS[key]);
}

export function currentView(engine: EngineHandle): ViewState {
  return {...VIEW_DEFAULTS, ...((engine.store.get('docs:view')?.[0] as Partial<ViewState>) ?? {})};
}

export function setView(engine: EngineHandle, patch: Partial<ViewState>) {
  void engine.client.host('viewSet', patch).catch(error => console.error(error));
}

const panelKey = (id: string) => `docs:panel-open:${id}`;

export function usePanelPresence(id: string) {
  const {store} = useEngine();
  useEffect(() => {
    store.set(panelKey(id), true);
    return () => store.set(panelKey(id), false);
  }, [store, id]);
}

export function useIsPanelOpen(id: string): boolean {
  return useEngineValue(panelKey(id), args => !!args[0], false);
}

export function isPanelOpen(engine: EngineHandle, id: string): boolean {
  return !!engine.store.get(panelKey(id))?.[0];
}
