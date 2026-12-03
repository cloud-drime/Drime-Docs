import {useEffect, useState} from 'react';
import {useLocale} from '../../../i18n';
import {useEngine} from '../../../engine/engine-context';

export const NUM_FORMAT = {
  bullet: 5,
  decimal: 13,
  lowerLetter: 46,
  lowerRoman: 47,
  none: 48,
  numberInDash: 49,
  russianLower: 52,
  russianUpper: 53,
  upperLetter: 60,
  upperRoman: 61,
} as const;

export const MORE_TYPES = -2;

export const NUMBER_SAMPLES: {value: number; label: string}[] = [
  {value: NUM_FORMAT.decimal, label: '1, 2, 3,…'},
  {value: NUM_FORMAT.lowerLetter, label: 'a, b, c,…'},
  {value: NUM_FORMAT.upperLetter, label: 'A, B, C,…'},
  {value: NUM_FORMAT.lowerRoman, label: 'i, ii, iii,…'},
  {value: NUM_FORMAT.upperRoman, label: 'I, II, III,…'},
];

const [DECIMAL_SAMPLE, ...LETTER_AND_ROMAN_SAMPLES] = NUMBER_SAMPLES;

const BASE_FORMATS: {value: number; label: string}[] = [DECIMAL_SAMPLE, {value: NUM_FORMAT.numberInDash, label: '- 1 -, - 2 -, - 3 -,…'}, ...LETTER_AND_ROMAN_SAMPLES];

const RUSSIAN_FORMATS: {value: number; label: string}[] = [
  ...BASE_FORMATS,
  {value: NUM_FORMAT.russianLower, label: 'а, б, в,…'},
  {value: NUM_FORMAT.russianUpper, label: 'А, Б, В,…'},
];

const RECENTS_KEY = 'docs.page-numbers.recent-formats';
const MAX_RECENTS = 5;

export function isKnownFormat(format: number | null | undefined): format is number {
  return format !== undefined && format !== null && format !== -1 && format !== NUM_FORMAT.none;
}

function readRecents(): number[] {
  try {
    const value = JSON.parse(localStorage.getItem(RECENTS_KEY) ?? '[]');
    return Array.isArray(value) ? value.filter(v => typeof v === 'number') : [];
  } catch {
    return [];
  }
}

export function rememberNumberFormat(format: number) {
  if (RUSSIAN_FORMATS.some(entry => entry.value === format)) return;
  const next = [format, ...readRecents().filter(v => v !== format)].slice(0, MAX_RECENTS);
  try {
    localStorage.setItem(RECENTS_KEY, JSON.stringify(next));
  } catch {}
}

export function useNumberFormats(current?: number) {
  const engine = useEngine();
  const localeCode = useLocale();
  const lang = localeCode || 'en';
  const base = lang.split('-')[0] === 'ru' ? RUSSIAN_FORMATS : BASE_FORMATS;
  const [recents, setRecents] = useState<{value: number; label: string}[]>([]);

  useEffect(() => {
    const wanted = [...new Set([...(current !== undefined ? [current] : []), ...readRecents()])].filter(
      format => !base.some(entry => entry.value === format),
    );
    let cancelled = false;
    Promise.all(wanted.map(format => engine.client.host<string>('layoutNumberFormatLabel', format, lang).then(label => ({value: format, label})))).then(next => {
      if (!cancelled) setRecents(next);
    });
    return () => {
      cancelled = true;
    };
  }, [engine, current, lang, base]);

  return [...base, ...recents];
}
