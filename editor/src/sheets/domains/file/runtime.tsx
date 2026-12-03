import {useEffect} from 'react';
import {message, Trans} from '../../../i18n';
import {ConfirmationDialog, toast} from '../../../ui';
import {type EngineHandle, useEngine} from '../../../engine/engine-context';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {attachFileLifecycle, type FileEvent} from '../../../shell/file/lifecycle';
import {openPrint} from './commands';
import {SHEET_ERRORS, SILENT_ERRORS, UNKNOWN_SHEET_ERROR} from './errors';
import {applySheetPreferences} from './preferences';

interface RejectedValue {
  title: string;
  text: string;
}

async function rejectValue(engine: EngineHandle, rule: RejectedValue | undefined) {
  const retry = await openEngineDialog(engine, ConfirmationDialog, {
    title: rule?.title || <Trans message="This value is not allowed" />,
    body: rule?.text || <Trans message="The value does not match the rule set for this cell. Pick one from its list or enter an allowed value." />,
    confirm: <Trans message="Retry" />,
  });
  if (!retry) await engine.client.call('asc_closeCellEditor', true);
  engine.focus();
}

function presentError(engine: EngineHandle, event: FileEvent) {
  const name = String(event.name);
  if (SILENT_ERRORS.has(name)) return;
  if (name === 'DataValidate') {
    void rejectValue(engine, event.validation as RejectedValue | undefined);
    return;
  }
  if (name === 'RemoveDuplicates') {
    const duplicates = Number(event.duplicates ?? 0);
    const unique = Number(event.unique ?? 0);
    toast.info(
      duplicates
        ? message(':duplicates duplicate values removed, :unique unique values remain.', {values: {duplicates, unique}})
        : message('No duplicate values found.'),
    );
    return;
  }
  const text = SHEET_ERRORS[name] ?? {...UNKNOWN_SHEET_ERROR, values: {value: name}};
  toast.danger(text, {duration: event.critical ? 15000 : 7000});
  if (name === 'EditingError' || name === 'CoAuthoringDisconnect') engine.store.set('docs:mode', 'view');
}

export function FileRuntime() {
  const engine = useEngine();

  useEffect(
    () =>
      attachFileLifecycle(engine, {
        ready: () => void applySheetPreferences(engine),
        error: event => presentError(engine, event),
        print: () => void openPrint(engine, 'print'),
      }),
    [engine],
  );

  return null;
}
