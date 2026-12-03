import {useCallback, useRef, useSyncExternalStore} from 'react';
import type {EngineEventMessage} from './engine-client';

export class EngineStore {
  private values = new Map<string, unknown[]>();
  private listeners = new Map<string, Set<() => void>>();

  apply(events: EngineEventMessage[]) {
    for (const event of events) {
      this.values.set(event.name, event.args);
      this.listeners.get(event.name)?.forEach(listener => listener());
    }
  }

  set(name: string, ...args: unknown[]) {
    this.apply([{name, args}]);
  }

  get(name: string): unknown[] | undefined {
    return this.values.get(name);
  }

  subscribe(name: string, listener: () => void) {
    let set = this.listeners.get(name);
    if (!set) {
      set = new Set();
      this.listeners.set(name, set);
    }
    set.add(listener);
    return () => void set!.delete(listener);
  }
}

export function useEngineSelector<T>(
  store: EngineStore,
  name: string,
  select: (args: unknown[]) => T,
  fallback: T,
  isEqual: (a: T, b: T) => boolean = Object.is,
): T {
  const cache = useRef<{args: unknown[] | undefined; value: T}>({args: undefined, value: fallback});
  const selectRef = useRef(select);
  selectRef.current = select;

  const getSnapshot = useCallback(() => {
    const args = store.get(name);
    if (args === cache.current.args) return cache.current.value;
    const next = args === undefined ? fallback : selectRef.current(args);
    cache.current = {
      args,
      value: isEqual(cache.current.value, next) ? cache.current.value : next,
    };
    return cache.current.value;
  }, [store, name]);

  const subscribe = useCallback((listener: () => void) => store.subscribe(name, listener), [store, name]);

  return useSyncExternalStore(subscribe, getSnapshot);
}

export function shallowEqual<T>(a: T, b: T): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false;
  const keysA = Object.keys(a as object);
  if (keysA.length !== Object.keys(b as object).length) return false;
  return keysA.every(key => Object.is((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]));
}
