import {useSyncExternalStore} from 'react';
import {SWATCHES, toHex} from './palettes';

const KEY = 'docs.recentColors.v1';
const MAX = 6;
const EMPTY: string[] = [];

let cache: string[] | null = null;
const listeners = new Set<() => void>();

function read(): string[] {
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(KEY);
    const list: unknown = raw ? JSON.parse(raw) : [];
    cache = Array.isArray(list) ? list.map(c => toHex(String(c))).filter((c): c is string => !!c).slice(0, MAX) : [];
  } catch {
    cache = [];
  }
  return cache;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== KEY) return;
    cache = null;
    listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

function persist(list: string[]): boolean {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

export function rememberColor(value: string) {
  const hex = toHex(value);
  if (!hex || SWATCHES.includes(hex)) return;
  const next = [hex, ...read().filter(c => c !== hex)].slice(0, MAX);
  cache = next;
  persist(next);
  listeners.forEach(listener => listener());
}

export function useRecentColors(): string[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}
