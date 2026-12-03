import {afterEach, describe, expect, it, vi} from 'vitest';
import {shortcutKeys} from '../../../src/ui/tooltip/tooltip';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('shortcutKeys', () => {
  it('lists the modifier names and the key on Windows', () => {
    vi.stubGlobal('navigator', {platform: 'Win32', userAgent: ''});
    expect(shortcutKeys({key: 'k', mod: true, alt: true, shift: true})).toEqual(['Ctrl', 'Alt', 'Shift', 'K']);
  });

  it('lists the modifier names it is given', () => {
    vi.stubGlobal('navigator', {platform: 'Win32', userAgent: ''});
    expect(shortcutKeys({key: 'l', mod: true, shift: true}, {mod: 'Strg', alt: 'Alt', shift: 'Umschalt'})).toEqual(['Strg', 'Umschalt', 'L']);
  });

  it('lists the modifier symbols and the key on a Mac', () => {
    vi.stubGlobal('navigator', {platform: 'Mac', userAgent: ''});
    expect(shortcutKeys({key: 'k', mod: true, alt: true, shift: true})).toEqual(['⌘', '⌥', '⇧', 'K']);
  });

  it('recognizes a Mac from the user agent when the platform is empty', () => {
    vi.stubGlobal('navigator', {platform: '', userAgent: 'Macintosh'});
    expect(shortcutKeys({key: 'z', mod: true})).toEqual(['⌘', 'Z']);
  });

  it('uses the modifier names when there is no navigator', () => {
    vi.stubGlobal('navigator', undefined);
    expect(shortcutKeys({key: 'z', mod: true})).toEqual(['Ctrl', 'Z']);
  });

  it('leaves named keys as they are', () => {
    vi.stubGlobal('navigator', {platform: 'Win32', userAgent: ''});
    expect(shortcutKeys({key: 'Enter', shift: true})).toEqual(['Shift', 'Enter']);
  });
});
