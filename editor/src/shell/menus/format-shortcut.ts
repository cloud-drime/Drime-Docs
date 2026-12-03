import type {ShortcutDef} from '../../commands/command';
import type {ModifierNames} from '../../ui';

const isMac = /Mac|iPhone|iPad/.test(navigator.platform);

const DEFAULT_NAMES: ModifierNames = isMac ? {mod: '⌘', alt: '⌥', shift: '⇧'} : {mod: 'Ctrl', alt: 'Alt', shift: 'Shift'};

export function formatShortcut({key, mod, shift, alt}: ShortcutDef, names: ModifierNames = DEFAULT_NAMES) {
  const parts = [mod && names.mod, alt && names.alt, shift && names.shift, key];
  return parts.filter(Boolean).join(isMac ? '' : ' + ');
}
