import {renderToStaticMarkup} from 'react-dom/server';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {FormattedBytes, FormattedDate, FormattedRelativeTime, formatBytes, formatRelativeTime} from '../../src/i18n/formatted';
import {I18nProvider} from '../../src/i18n/i18n-context';

const SECOND = 1000;
const HOUR = 3600 * SECOND;
const DAY = 24 * HOUR;
const NOW = Date.UTC(2024, 0, 15, 12);

describe('formatBytes', () => {
  it('formats sizes below a kilobyte in whole bytes', () => {
    expect(formatBytes(0, 'en')).toBe('0 bytes');
    expect(formatBytes(512, 'en')).toBe('512 bytes');
  });

  it('scales to the largest unit the size reaches', () => {
    expect(formatBytes(1024, 'en')).toBe('1 kB');
    expect(formatBytes(1536, 'en')).toBe('1.5 kB');
    expect(formatBytes(1.5 * 1024 ** 2, 'en')).toBe('1.5 MB');
    expect(formatBytes(1024 ** 3, 'en')).toBe('1 GB');
    expect(formatBytes(1024 ** 4, 'en')).toBe('1 TB');
  });

  it('stops at terabytes', () => {
    expect(formatBytes(1024 ** 5, 'en')).toBe('1,024 TB');
  });

  it('formats in the given locale', () => {
    expect(formatBytes(1536, 'de')).toBe('1,5 kB');
  });

  it('returns nothing for a missing or infinite size', () => {
    expect(formatBytes(null, 'en')).toBe('');
    expect(formatBytes(undefined, 'en')).toBe('');
    expect(formatBytes(Number.NaN, 'en')).toBe('');
    expect(formatBytes(Infinity, 'en')).toBe('');
  });
});

describe('formatRelativeTime', () => {
  it('says now for the current moment', () => {
    expect(formatRelativeTime(NOW, 'en', NOW)).toBe('now');
  });

  it('counts seconds below a minute', () => {
    expect(formatRelativeTime(NOW - 59 * SECOND, 'en', NOW)).toBe('59 seconds ago');
  });

  it('moves to the next unit once the count reaches it', () => {
    expect(formatRelativeTime(NOW - 60 * SECOND, 'en', NOW)).toBe('1 minute ago');
    expect(formatRelativeTime(NOW - 3 * DAY, 'en', NOW)).toBe('3 days ago');
    expect(formatRelativeTime(NOW - 7 * DAY, 'en', NOW)).toBe('last week');
  });

  it('describes moments in the future', () => {
    expect(formatRelativeTime(NOW + 2 * HOUR, 'en', NOW)).toBe('in 2 hours');
  });

  it('names the adjacent days', () => {
    expect(formatRelativeTime(NOW - DAY, 'en', NOW)).toBe('yesterday');
    expect(formatRelativeTime(NOW + DAY, 'en', NOW)).toBe('tomorrow');
  });

  it('accepts a date, a timestamp and a date string', () => {
    const then = NOW - 3 * HOUR;
    expect(formatRelativeTime(new Date(then), 'en', NOW)).toBe('3 hours ago');
    expect(formatRelativeTime(then, 'en', NOW)).toBe('3 hours ago');
    expect(formatRelativeTime(new Date(then).toISOString(), 'en', NOW)).toBe('3 hours ago');
  });

  it('formats in the given locale', () => {
    expect(formatRelativeTime(NOW - DAY, 'de', NOW)).toBe('gestern');
  });

  it('returns nothing for a missing or invalid date', () => {
    expect(formatRelativeTime(null, 'en', NOW)).toBe('');
    expect(formatRelativeTime('', 'en', NOW)).toBe('');
    expect(formatRelativeTime('not a date', 'en', NOW)).toBe('');
  });
});

describe('FormattedDate', () => {
  const date = new Date(2024, 0, 15, 9, 5);

  it('uses the short preset by default', () => {
    expect(renderToStaticMarkup(<FormattedDate date={date} />)).toBe('Jan 15, 2024');
  });

  it('uses the requested preset', () => {
    expect(renderToStaticMarkup(<FormattedDate date={date} preset="long" />)).toBe('January 15, 2024');
    expect(renderToStaticMarkup(<FormattedDate date={date} preset="numericDate" />)).toBe('01/15/2024');
  });

  it('formats in the provider locale', () => {
    expect(renderToStaticMarkup(<I18nProvider locale="de"><FormattedDate date={date} preset="long" /></I18nProvider>)).toBe('15. Januar 2024');
    expect(renderToStaticMarkup(<I18nProvider locale="de"><FormattedDate date={date} preset="time" /></I18nProvider>)).toBe('09:05');
  });

  it('renders nothing for an invalid date', () => {
    expect(renderToStaticMarkup(<FormattedDate date="not a date" />)).toBe('');
  });
});

describe('FormattedBytes', () => {
  it('formats in the provider locale', () => {
    expect(renderToStaticMarkup(<I18nProvider locale="de"><FormattedBytes bytes={1536} /></I18nProvider>)).toBe('1,5 kB');
  });
});

describe('FormattedRelativeTime', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('describes the date relative to the current time', () => {
    vi.useFakeTimers({now: NOW});
    expect(renderToStaticMarkup(<FormattedRelativeTime date={NOW - HOUR} />)).toBe('1 hour ago');
  });
});
