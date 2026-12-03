import {ShortcutsDialog} from '../../../../shell/file/shortcuts-dialog';
import {SHORTCUT_BINDINGS} from '../shortcut-bindings.generated';
import {SHEETS_SHORTCUT_GROUPS} from '../shortcut-table';

export function SheetsShortcutsDialog() {
  return <ShortcutsDialog groups={SHEETS_SHORTCUT_GROUPS} bindings={SHORTCUT_BINDINGS} />;
}
