import {afterEach, describe, expect, it, vi} from 'vitest';
import type {MessageDescriptor} from '../../../src/i18n';
import {capsOf, keyName} from '../../../src/shell/file/shortcuts-dialog';
import {modifierNames} from '../../../src/ui/tooltip/tooltip';

const GERMAN: Record<string, string> = {'Page Up key': 'Bild auf', 'Delete key': 'Entf', 'Home key': 'Pos1', Ctrl: 'Strg', Shift: 'Umschalt'};
const german = ({message}: MessageDescriptor) => GERMAN[message] ?? message;
const english = ({message}: MessageDescriptor) => message;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('shortcut key names', () => {
  it('names the keys the way the keyboard of the language does', () => {
    expect(keyName('PageUp', german)).toBe('Bild auf');
    expect(keyName('Delete', german)).toBe('Entf');
    expect(keyName('Home', german)).toBe('Pos1');
  });

  it('falls back to the short English name without a translation', () => {
    expect(keyName('PageUp', english)).toBe('Page Up');
    expect(keyName('Delete', english)).toBe('Del');
    expect(keyName('Escape', german)).toBe('Esc');
  });

  it('leaves letters, digits and symbols alone', () => {
    expect(keyName('KeyB', german)).toBe('B');
    expect(keyName('Digit5', german)).toBe('5');
    expect(keyName('BracketLeft', german)).toBe('[');
  });

  it('builds the caps with the translated modifiers', () => {
    vi.stubGlobal('navigator', {platform: 'Win32', userAgent: ''});
    expect(capsOf(['Delete', 1, 1, 0, 0, ''], modifierNames(german), german)).toEqual(['Strg', 'Umschalt', 'Entf']);
  });
});

describe('modifierNames', () => {
  it('translates the modifier names outside React', () => {
    vi.stubGlobal('navigator', {platform: 'Win32', userAgent: ''});
    expect(modifierNames(german)).toEqual({mod: 'Strg', alt: 'Alt', shift: 'Umschalt'});
  });

  it('uses the symbols on a Mac', () => {
    vi.stubGlobal('navigator', {platform: 'Mac', userAgent: ''});
    expect(modifierNames(german)).toEqual({mod: '⌘', alt: '⌥', shift: '⇧'});
  });
});
