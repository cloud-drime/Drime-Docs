import {createContext, ReactNode, useContext, useEffect, useMemo, useRef} from 'react';
import {EngineClient} from './engine-client';
import {EngineStore, useEngineSelector} from './engine-store';
import type {DocsHost, DocsId} from '../host';

export interface EngineHandle {
  client: EngineClient;
  store: EngineStore;
  readonly host: DocsHost;
  fileId: DocsId;
  frame: () => HTMLIFrameElement | null;
  focus: () => void;
  restoreFocus: () => void;
}

const EngineContext = createContext<EngineHandle | null>(null);

export function EngineProvider({value, children}: {value: EngineHandle; children: ReactNode}) {
  return <EngineContext.Provider value={value}>{children}</EngineContext.Provider>;
}

export function useEngine(): EngineHandle {
  const engine = useContext(EngineContext);
  if (!engine) throw new Error('useEngine outside an EngineProvider');
  return engine;
}

export function useEngineValue<T>(
  name: string,
  select: (args: unknown[]) => T,
  fallback: T,
  isEqual?: (a: T, b: T) => boolean,
): T {
  const {store} = useEngine();
  return useEngineSelector(store, name, select, fallback, isEqual);
}

export function useEngineEvent<A extends unknown[]>(name: string, handler: (...args: A) => void) {
  const {store} = useEngine();
  const latest = useRef(handler);
  latest.current = handler;
  useEffect(() => store.subscribe(name, () => latest.current(...((store.get(name) ?? []) as A))), [store, name]);
}

export function useEngineOpened() {
  return useEngineValue('docs:engine-status', args => args[0] === 'opening' || args[0] === 'ready', false);
}

export function useEngineCall() {
  const engine = useEngine();
  return useMemo(() => {
    return <T = unknown,>(method: string, ...args: unknown[]) => {
      const result = engine.client.call<T>(method, ...args);
      result.catch(error => console.error(error));
      return result;
    };
  }, [engine]);
}
