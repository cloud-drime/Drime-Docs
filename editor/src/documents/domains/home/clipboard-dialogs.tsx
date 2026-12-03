import {EngineHandle} from '../../../engine/engine-context';
import {CopyWarningDialog, copyWarningHidden} from '../../../shell/clipboard-warning';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {readHomeState} from './home-state';

export async function runClipboard(engine: EngineHandle, type: 'cut' | 'copy' | 'paste') {
  const allowed = await engine.client.host<boolean>('homeClipboard', type);
  if (allowed || copyWarningHidden()) return;
  if (type === 'paste' || readHomeState(engine).canCopy) await openEngineDialog(engine, CopyWarningDialog, {});
}
