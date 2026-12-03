import type {EngineHandle} from '../../../engine/engine-context';

interface SheetPreferences {
  locale?: number;
  r1c1?: boolean;
}

const KEY = 'sheets.preferences';

export function loadSheetPreferences(): SheetPreferences {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) || '{}') as unknown;
    return stored && typeof stored === 'object' && !Array.isArray(stored) ? (stored as SheetPreferences) : {};
  } catch {
    return {};
  }
}

export function saveSheetPreferences(values: SheetPreferences) {
  try {
    localStorage.setItem(KEY, JSON.stringify(values));
  } catch {}
}

export async function applySheetPreferences(engine: EngineHandle) {
  const {locale, r1c1} = loadSheetPreferences();
  if (locale === undefined && r1c1 === undefined) return;
  await engine.client.host('cellApplySettings', {locale, r1c1});
}
