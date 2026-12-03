import {ShortcutsDialog as ShortcutSheet} from '../../../../shell/file/shortcuts-dialog';
import {SHORTCUT_BINDINGS} from '../shortcut-bindings.generated';
import {SHORTCUT_GROUPS} from '../shortcut-table';

export function ShortcutsDialog() {
  return <ShortcutSheet groups={SHORTCUT_GROUPS} bindings={SHORTCUT_BINDINGS} />;
}
