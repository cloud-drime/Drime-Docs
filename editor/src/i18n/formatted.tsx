import {useMemo} from 'react';
import {useLocale} from './i18n-context';

export type DatePreset = 'short' | 'long' | 'numericDate' | 'numericDateTime' | 'time';

const DATE_PRESETS: Record<DatePreset, Intl.DateTimeFormatOptions> = {
  short: {year: 'numeric', month: 'short', day: '2-digit'},
  long: {year: 'numeric', month: 'long', day: 'numeric'},
  numericDate: {year: 'numeric', month: '2-digit', day: '2-digit'},
  numericDateTime: {year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'},
  time: {hour: '2-digit', minute: '2-digit'},
};

type DateInput = string | number | Date | null | undefined;

function toDate(value: DateInput): Date | null {
  if (value == null || value === '') return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function useDateFormatter(preset: DatePreset = 'short') {
  const locale = useLocale();
  return useMemo(() => {
    const format = new Intl.DateTimeFormat(locale, DATE_PRESETS[preset]);
    return (value: DateInput) => {
      const date = toDate(value);
      return date ? format.format(date) : '';
    };
  }, [locale, preset]);
}

export function FormattedDate({date, preset}: {date: DateInput; preset?: DatePreset}) {
  const format = useDateFormatter(preset);
  return <>{format(date)}</>;
}

const RELATIVE_STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['second', 60],
  ['minute', 60],
  ['hour', 24],
  ['day', 7],
  ['week', 4.34524],
  ['month', 12],
  ['year', Infinity],
];

export function formatRelativeTime(value: DateInput, locale: string, now = Date.now()): string {
  const date = toDate(value);
  if (!date) return '';
  let amount = (date.getTime() - now) / 1000;
  const format = new Intl.RelativeTimeFormat(locale, {numeric: 'auto'});
  for (const [unit, size] of RELATIVE_STEPS) {
    if (Math.abs(amount) < size) return format.format(Math.round(amount), unit);
    amount /= size;
  }
  return '';
}

export function FormattedRelativeTime({date}: {date: DateInput}) {
  const locale = useLocale();
  return <>{formatRelativeTime(date, locale)}</>;
}

const BYTE_UNITS = ['byte', 'kilobyte', 'megabyte', 'gigabyte', 'terabyte'] as const;

export function formatBytes(bytes: number | null | undefined, locale: string): string {
  if (bytes == null || !Number.isFinite(bytes)) return '';
  const exponent = Math.min(Math.floor(Math.log(Math.max(bytes, 1)) / Math.log(1024)), BYTE_UNITS.length - 1);
  const value = bytes / 1024 ** exponent;
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: BYTE_UNITS[exponent],
    unitDisplay: exponent === 0 ? 'long' : 'short',
    maximumFractionDigits: exponent === 0 ? 0 : 1,
  }).format(value);
}

export function FormattedBytes({bytes}: {bytes: number | null | undefined}) {
  const locale = useLocale();
  return <>{formatBytes(bytes, locale)}</>;
}
