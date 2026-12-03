import {describe, expect, it} from 'vitest';
import {SHELL_KEYS, SHORTCUT_FALLBACK, SHORTCUT_MAP} from '../../../../src/documents/domains/context/shortcuts';

describe('editor shortcuts', () => {
  it('maps every key the editor handles to a command', () => {
    expect(SHELL_KEYS.filter(entry => !SHORTCUT_MAP[entry.id])).toEqual([]);
  });

  it('binds each key combination once', () => {
    const combos = SHELL_KEYS.map(entry => [entry.key.toLowerCase(), !!entry.mod, !!entry.shift, !!entry.alt].join(' '));
    expect(combos.filter((combo, index) => combos.indexOf(combo) !== index)).toEqual([]);
  });

  it('offers an engine fallback only for shortcuts it maps', () => {
    expect(Object.keys(SHORTCUT_FALLBACK).filter(id => !SHORTCUT_MAP[id])).toEqual([]);
  });
});
