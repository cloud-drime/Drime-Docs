import {EditIcon, ShowIcon} from '@drime-docs/icons';
import {toast} from '../../../ui';
import {message} from '../../../i18n';
import {useEngine} from '../../../engine/engine-context';
import {type EditorMode, useEditorMode} from '../../../commands/command-context';
import {type ModeOption, ModePicker, notifyViewMode} from '../../../shell/mode-picker';

type SheetsMode = Extract<EditorMode, 'edit' | 'view'>;

const MODES: ModeOption<SheetsMode>[] = [
  {id: 'edit', label: message('Edit'), description: message('Change the spreadsheet directly'), icon: <EditIcon size="sm" />},
  {id: 'view', label: message('View'), description: message('Read without changing anything'), icon: <ShowIcon size="sm" />},
];

const VIEW_TOAST = 'sheets-view-mode';

export function useApplyMode() {
  const engine = useEngine();
  return (mode: SheetsMode) => {
    engine.store.set('docs:mode', mode);
    void engine.client.call('asc_setViewMode', mode === 'view').catch(() => {});
    if (mode === 'view') {
      notifyViewMode(VIEW_TOAST, () => {
        engine.store.set('docs:mode', 'edit');
        void engine.client.call('asc_setViewMode', false).catch(() => {});
        engine.focus();
      });
    } else {
      toast.dismiss(VIEW_TOAST);
    }
    engine.focus();
  };
}

export function SheetsModeSelector({canEdit}: {canEdit: boolean}) {
  const mode = useEditorMode();
  const apply = useApplyMode();
  const current = canEdit ? (MODES.find(item => item.id === mode) ?? MODES[1]) : MODES[1];
  return (
    <ModePicker
      current={current}
      options={MODES}
      fixed={!canEdit}
      onSelect={next => {
        if (next !== mode) apply(next);
      }}
    />
  );
}
