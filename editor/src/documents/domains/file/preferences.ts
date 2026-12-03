import type {EngineHandle} from '../../../engine/engine-context';
import {matches, PHONE_QUERY} from '../../../shell/responsive';

type UnitPreference = 'cm' | 'pt' | 'in';
type FontRenderPreference = 'windows' | 'mac' | 'native';
type MacrosPreference = 'stop' | 'warn' | 'run';

export interface AutoCorrectPreferences {
  mathReplaceOnType: boolean;
  mathAdded: [string, string][];
  mathRemoved: string[];
  functionsAdded: string[];
  functionsRemoved: string[];
  exceptionsAdded: Record<string, string[]>;
  exceptionsRemoved: Record<string, string[]>;
  smartQuotes: boolean;
  hyphens: boolean;
  bulleted: boolean;
  numbered: boolean;
  doubleSpacePeriod: boolean;
  hyperlinks: boolean;
  firstLetterSentences: boolean;
  firstLetterCells: boolean;
}

export interface DocsPreferences {
  autosave: boolean;
  forcesave: boolean;
  pasteButton: boolean;
  smartSelection: boolean;
  compatibleSave: boolean;
  coEditFast: boolean;
  reviewHover: boolean;
  showChanges: 'none' | 'all' | 'last';
  showComments: boolean;
  showResolvedComments: boolean;
  spellcheck: boolean;
  ignoreUppercase: boolean;
  ignoreNumbers: boolean;
  numeral: 'arabic' | 'hindi' | 'context';
  documentDark: boolean;
  screenReader: boolean;
  alignGuides: boolean;
  unit: UnitPreference;
  zoom: number;
  fontRender: FontRenderPreference;
  fontCache: boolean;
  macros: MacrosPreference;
  autoCorrect: AutoCorrectPreferences;
}

export const DEFAULT_AUTO_CORRECT: AutoCorrectPreferences = {
  mathReplaceOnType: true,
  mathAdded: [],
  mathRemoved: [],
  functionsAdded: [],
  functionsRemoved: [],
  exceptionsAdded: {},
  exceptionsRemoved: {},
  smartQuotes: true,
  hyphens: true,
  bulleted: true,
  numbered: true,
  doubleSpacePeriod: /Mac|iPhone|iPad/.test(navigator.platform),
  hyperlinks: true,
  firstLetterSentences: true,
  firstLetterCells: true,
};

const DEFAULT_PREFERENCES: DocsPreferences = {
  autosave: true,
  forcesave: false,
  pasteButton: true,
  smartSelection: false,
  compatibleSave: false,
  coEditFast: true,
  reviewHover: false,
  showChanges: 'none',
  showComments: true,
  showResolvedComments: false,
  spellcheck: true,
  ignoreUppercase: true,
  ignoreNumbers: true,
  numeral: 'arabic',
  documentDark: false,
  screenReader: false,
  alignGuides: true,
  unit: 'cm',
  zoom: 100,
  fontRender: 'windows',
  fontCache: true,
  macros: 'warn',
  autoCorrect: DEFAULT_AUTO_CORRECT,
};

const STORAGE_KEY = 'docs.preferences.v1';

export function loadPreferences(): DocsPreferences {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (stored && typeof stored === 'object') {
      return {...DEFAULT_PREFERENCES, ...stored, autoCorrect: {...DEFAULT_AUTO_CORRECT, ...(stored.autoCorrect ?? {})}};
    }
  } catch {}
  return {...DEFAULT_PREFERENCES, autoCorrect: {...DEFAULT_AUTO_CORRECT}};
}

export function savePreferences(preferences: DocsPreferences) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
  } catch {}
}

export const FIT_PAGE_ZOOM = -1;
export const FIT_WIDTH_ZOOM = -2;

export async function applyPreferences(engine: EngineHandle, preferences: DocsPreferences) {
  await engine.client.host('fileApplyPreferences', matches(PHONE_QUERY) ? {...preferences, zoom: FIT_WIDTH_ZOOM} : preferences);
  await engine.client.host('fileSetMacrosMode', preferences.macros);
  engine.store.set('docs:preferences', preferences);
  engine.store.set('docs:units', preferences.unit);
}
