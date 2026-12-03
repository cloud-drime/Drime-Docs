import {useSyncExternalStore} from 'react';
import {message, type MessageDescriptor} from '../../../i18n';
import {useEngineValue} from '../../../engine/engine-context';

export interface FormulaFunction {
  name: string;
  locale: string;
  group: string;
  args: string;
  description: string;
  argDescriptions: string[];
  custom: boolean;
}

export interface FormulaCatalogue {
  lang: string;
  functionLang: string;
  separator: string;
  groups: {id: string; functions: string[]}[];
  functions: Record<string, FormulaFunction>;
}

export const POP_UP = {func: 1, range: 2, table: 3, constant: 12} as const;

const GROUP_LABELS: Record<string, MessageDescriptor> = {
  Financial: message('Financial'),
  Logical: message('Logical'),
  TextAndData: message('Text and data'),
  DateAndTime: message('Date and time'),
  LookupAndReference: message('Lookup and reference'),
  Mathematic: message('Math and trigonometry'),
  Cube: message('Cube'),
  Database: message('Database'),
  Engineering: message('Engineering'),
  Information: message('Information'),
  Statistical: message('Statistical'),
  Custom: message('Custom'),
};

const FALLBACK: Record<string, {args: string; description: MessageDescriptor}> = {
  SINGLE: {args: '(value)', description: message('Returns a single value from a range or an array by implicit intersection')},
  AREAS: {args: '(reference)', description: message('Returns the number of areas in a reference, an area being a range of contiguous cells or a single cell')},
};

export function useFormulaCatalogue(): FormulaCatalogue | null {
  return useEngineValue('cell:formulas', args => (args[0] as FormulaCatalogue) ?? null, null);
}

export function functionArgs(fn: FormulaFunction, separator = ','): string {
  return fn.args || FALLBACK[fn.name]?.args.replace(/,/g, separator) || '()';
}

export function functionDescription(fn: FormulaFunction | undefined, trans: (descriptor: MessageDescriptor) => string): string {
  if (!fn) return '';
  if (fn.description) return fn.description;
  const fallback = FALLBACK[fn.name];
  return fallback ? trans(fallback.description) : '';
}

export function sortedGroups(catalogue: FormulaCatalogue, trans: (descriptor: MessageDescriptor) => string) {
  const collator = new Intl.Collator(undefined, {sensitivity: 'base'});
  return catalogue.groups
    .filter(group => group.functions.length)
    .map(group => ({id: group.id, label: GROUP_LABELS[group.id] ? trans(GROUP_LABELS[group.id]) : group.id, functions: byName(catalogue, group.functions)}))
    .sort((a, b) => collator.compare(a.label, b.label));
}

function byName(catalogue: FormulaCatalogue, names: string[]): FormulaFunction[] {
  return names
    .map(name => catalogue.functions[name])
    .filter((fn): fn is FormulaFunction => !!fn)
    .sort((a, b) => (a.locale < b.locale ? -1 : a.locale > b.locale ? 1 : 0));
}

export function allFunctions(catalogue: FormulaCatalogue): FormulaFunction[] {
  return byName(catalogue, Object.keys(catalogue.functions));
}

export function searchFunctions(catalogue: FormulaCatalogue, query: string): FormulaFunction[] {
  const needle = query.trim().toUpperCase();
  if (!needle) return [];
  const matches = allFunctions(catalogue).filter(fn => fn.locale.toUpperCase().includes(needle));
  const score = (fn: FormulaFunction) => {
    const name = fn.locale.toUpperCase();
    return name === needle ? 0 : name.startsWith(needle) ? 1 : 2;
  };
  return matches.sort((a, b) => score(a) - score(b));
}

const RECENT_KEY = 'drime.sheets.recentFunctions';
const RECENT_DEFAULT = ['SUM', 'AVERAGE', 'COUNT', 'MAX', 'MIN', 'IF'];
const RECENT_LIMIT = 10;
const recentListeners = new Set<() => void>();
let recentCache: string[] | null = null;

function readRecent(): string[] {
  if (recentCache) return recentCache;
  try {
    const stored = JSON.parse(localStorage.getItem(RECENT_KEY) ?? 'null') as unknown;
    recentCache = Array.isArray(stored) && stored.every(item => typeof item === 'string') ? stored : RECENT_DEFAULT;
  } catch {
    recentCache = RECENT_DEFAULT;
  }
  return recentCache;
}

export function pushRecentFunction(name: string) {
  recentCache = [name, ...readRecent().filter(item => item !== name)].slice(0, RECENT_LIMIT);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(recentCache));
  } catch {}
  recentListeners.forEach(listener => listener());
}

export function useRecentFunctions(): string[] {
  return useSyncExternalStore(
    listener => {
      recentListeners.add(listener);
      return () => void recentListeners.delete(listener);
    },
    readRecent,
  );
}
