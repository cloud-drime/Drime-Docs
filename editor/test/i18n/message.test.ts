import {describe, expect, it} from 'vitest';
import {interpolate, message} from '../../src/i18n/message';

describe('message', () => {
  it('describes a message by its English text', () => {
    expect(message('Save')).toEqual({message: 'Save'});
  });

  it('carries the values to interpolate', () => {
    expect(message('Page :page', {values: {page: 3}})).toEqual({message: 'Page :page', values: {page: 3}});
  });
});

describe('interpolate', () => {
  it('returns the template unchanged without values', () => {
    expect(interpolate('Hello :name')).toBe('Hello :name');
  });

  it('replaces a placeholder with a string value', () => {
    expect(interpolate('Hello :name', {name: 'Ada'})).toBe('Hello Ada');
  });

  it('replaces a placeholder with a number value', () => {
    expect(interpolate(':count files', {count: 0})).toBe('0 files');
  });

  it('replaces every occurrence of a placeholder', () => {
    expect(interpolate(':a and :a', {a: 'x'})).toBe('x and x');
  });

  it('replaces several placeholders', () => {
    expect(interpolate(':done of :total', {done: 2, total: 5})).toBe('2 of 5');
  });

  it('renders null and undefined values as nothing', () => {
    expect(interpolate('[:a][:b]', {a: null, b: undefined})).toBe('[][]');
  });

  it('keeps a placeholder that has no value', () => {
    expect(interpolate('Hello :name', {other: 'x'})).toBe('Hello :name');
  });

  it('keeps a placeholder whose value is not text', () => {
    expect(interpolate('Open :link', {link: () => null as never})).toBe('Open :link');
  });

  it('reads the whole placeholder name, not a prefix of it', () => {
    expect(interpolate(':names', {name: 'x'})).toBe(':names');
  });

  it('accepts underscores and digits after the first letter of a name', () => {
    expect(interpolate(':first_name2', {first_name2: 'Ada'})).toBe('Ada');
  });

  it('ignores a colon followed by a digit', () => {
    expect(interpolate('At 10:30', {30: 'x'})).toBe('At 10:30');
  });
});
