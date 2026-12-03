import {useSyncExternalStore} from 'react';

export const PHONE_QUERY = '(max-width: 767.98px)';
export const SHORT_QUERY = '(max-height: 500px)';
export const TOUCH_QUERY = '(hover: none) and (pointer: coarse)';

const watchers = new Map<string, (notify: () => void) => () => void>();

function watcher(query: string) {
  let watch = watchers.get(query);
  if (!watch) {
    watch = notify => {
      const list = window.matchMedia(query);
      list.addEventListener('change', notify);
      return () => list.removeEventListener('change', notify);
    };
    watchers.set(query, watch);
  }
  return watch;
}

export function matches(query: string): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(query).matches;
}

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    watcher(query),
    () => matches(query),
    () => false,
  );
}

export const usePhone = () => useMediaQuery(PHONE_QUERY);
export const useShort = () => useMediaQuery(SHORT_QUERY);
