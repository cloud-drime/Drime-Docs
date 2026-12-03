import {useEffect, useSyncExternalStore} from 'react';
import {useEngine, type EngineHandle} from '../../../engine/engine-context';

export interface FormulaPreferences {
  functionLang: string;
  r1c1: boolean;
  hints: boolean;
}

const PREFERENCES_KEY = 'drime.sheets.formulaPreferences';
const DEFAULTS: FormulaPreferences = {functionLang: 'en', r1c1: false, hints: true};
const listeners = new Set<() => void>();
let cached: FormulaPreferences | null = null;

export function readPreferences(): FormulaPreferences {
  if (cached) return cached;
  try {
    cached = {...DEFAULTS, ...(JSON.parse(localStorage.getItem(PREFERENCES_KEY) ?? '{}') as Partial<FormulaPreferences>)};
  } catch {
    cached = DEFAULTS;
  }
  return cached;
}

export function savePreferences(next: FormulaPreferences) {
  cached = next;
  try {
    localStorage.setItem(PREFERENCES_KEY, JSON.stringify(next));
  } catch {}
  listeners.forEach(listener => listener());
}

export function useFormulaPreferences(): FormulaPreferences {
  return useSyncExternalStore(
    listener => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    readPreferences,
  );
}

export function applyPreferences(engine: EngineHandle, preferences: FormulaPreferences = readPreferences()) {
  void engine.client.host('cellFormulaLanguage', preferences.functionLang).catch(() => {});
  void engine.client.host('cellReferenceStyle', preferences.r1c1).catch(() => {});
}

export function useApplyPreferences(ready: boolean) {
  const engine = useEngine();
  useEffect(() => {
    if (ready) applyPreferences(engine);
  }, [engine, ready]);
}
