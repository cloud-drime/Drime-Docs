import {afterEach, describe, expect, it, vi} from 'vitest';

async function formatShortcutOn(platform: string) {
  vi.stubGlobal('navigator', {platform});
  vi.resetModules();
  const {formatShortcut} = await import('../../../src/shell/menus/format-shortcut');
  return formatShortcut;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('formatShortcut on Windows', () => {
  it('joins the modifier names and the key with plus signs', async () => {
    const formatShortcut = await formatShortcutOn('Win32');
    expect(formatShortcut({key: 'S', mod: true})).toBe('Ctrl + S');
  });

  it('orders the modifiers as Ctrl, Alt, Shift', async () => {
    const formatShortcut = await formatShortcutOn('Win32');
    expect(formatShortcut({key: 'K', shift: true, alt: true, mod: true})).toBe('Ctrl + Alt + Shift + K');
  });

  it('writes the modifier names it is given', async () => {
    const formatShortcut = await formatShortcutOn('Win32');
    expect(formatShortcut({key: 'L', mod: true, shift: true}, {mod: 'Strg', alt: 'Alt', shift: 'Umschalt'})).toBe('Strg + Umschalt + L');
  });

  it('shows a key without modifiers on its own', async () => {
    const formatShortcut = await formatShortcutOn('Win32');
    expect(formatShortcut({key: 'F1'})).toBe('F1');
  });
});

describe('formatShortcut on a Mac, an iPad or an iPhone', () => {
  it('writes the modifier symbols before the key without separators', async () => {
    const formatShortcut = await formatShortcutOn('Mac');
    expect(formatShortcut({key: 'S', mod: true})).toBe('⌘S');
  });

  it('orders the modifiers as Command, Option, Shift', async () => {
    const formatShortcut = await formatShortcutOn('Mac');
    expect(formatShortcut({key: 'K', shift: true, alt: true, mod: true})).toBe('⌘⌥⇧K');
  });

  it('uses the symbols on an iPad and an iPhone', async () => {
    expect((await formatShortcutOn('iPad'))({key: 'Z', mod: true})).toBe('⌘Z');
    expect((await formatShortcutOn('iPhone'))({key: 'Z', mod: true})).toBe('⌘Z');
  });
});
