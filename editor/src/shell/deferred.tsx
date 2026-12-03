import {type ComponentType, useEffect, useState} from 'react';

type DeferredComponent<P extends object> = ComponentType<P> & {preload(): void};

export function deferred<P extends object>(load: () => Promise<ComponentType<P>>, Fallback: ComponentType<P>): DeferredComponent<P> {
  let loaded: ComponentType<P> | null = null;
  let pending: Promise<ComponentType<P>> | null = null;

  const request = () => {
    pending ??= load().then(
      component => (loaded = component),
      error => {
        pending = null;
        throw error;
      },
    );
    return pending;
  };

  function Deferred(props: P) {
    const [Component, setComponent] = useState(() => loaded);

    useEffect(() => {
      if (Component) return;
      let alive = true;
      request().then(
        component => alive && setComponent(() => component),
        error => console.error(error),
      );
      return () => {
        alive = false;
      };
    }, [Component]);

    return Component ? <Component {...props} /> : <Fallback {...props} />;
  }

  return Object.assign(Deferred, {preload: () => void request().catch(() => {})});
}

type LazyModule<M> = (() => Promise<M>) & {preload(): void};

export function lazyModule<M>(load: () => Promise<M>): LazyModule<M> {
  let pending: Promise<M> | null = null;
  const get = () =>
    (pending ??= load().catch(error => {
      pending = null;
      throw error;
    }));
  return Object.assign(get, {preload: () => void get().catch(() => {})});
}

export function lazyComponent<P extends object>(load: () => Promise<ComponentType<P>>): DeferredComponent<P> {
  return deferred(load, Empty);
}

function Empty() {
  return null;
}

export function whenIdle(task: () => void, timeout = 3000): () => void {
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(task, {timeout});
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(task, 500);
  return () => window.clearTimeout(id);
}

export const placeholder = (width: number, height = 120) => <div style={{width, height}} />;
