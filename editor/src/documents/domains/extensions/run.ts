import {message} from '../../../i18n';
import {toast} from '../../../ui';
import type {EngineHandle} from '../../../engine/engine-context';
import type {EditorMode} from '../../../commands/command-context';
import {lazyModule} from '../../../shell/deferred';
import {openEngineDialog} from '../../../shell/engine-dialog';
import type {ConsentChoice, ConsentProps} from './consent-dialog';
import {isTrusted, listMacros, type Macro, type RunResult, runAutostartMacros, runSavedMacro, trustCode} from './macros-store';

export const consentDialog = lazyModule(() => import('./consent-dialog').then(module => module.ConsentDialog));
export const macrosDialog = lazyModule(() => import('./macros-dialog').then(module => module.MacrosDialog));

const editing = (engine: EngineHandle) => ((engine.store.get('docs:mode')?.[0] as EditorMode | undefined) ?? 'view') !== 'view';

export async function openMacros(engine: EngineHandle, select?: string) {
  if (!editing(engine)) return;
  await openEngineDialog(engine, await macrosDialog(), {select});
}

function reportRun(name: string, result: RunResult) {
  if (result.ok) {
    toast.info(message('“:name” ran', {values: {name}}), {duration: 3000});
  } else if (result.code === 'read-only') {
    toast.info(message('Macros can only run while you edit the document.'));
  } else if (result.code === 'missing') {
    toast.danger(message('This macro no longer exists.'));
  } else if (result.code === 'timeout') {
    toast.danger(message('“:name” took too long and was stopped.', {values: {name}}));
  } else {
    toast.danger(message('“:name” stopped with an error: :error', {values: {name, error: result.error ?? ''}}), {duration: 9000});
  }
}

export async function runMacroWithConsent(engine: EngineHandle, macro: Macro) {
  if (!editing(engine)) return;
  if (!(await isTrusted(macro.value))) {
    const choice = await openEngineDialog<ConsentProps, ConsentChoice>(engine, await consentDialog(), {
      title: message('Run “:name”?', {values: {name: macro.name}}),
      text: message('Someone else wrote or changed this macro. A macro can change the whole document. Run it only if you trust it.'),
      names: [],
      runLabel: message('Run'),
    });
    if (choice === 'review') return openMacros(engine, macro.guid);
    if (choice !== 'run') return;
    await trustCode([macro.value]);
  }
  reportRun(macro.name, await runSavedMacro(engine, macro.guid));
}

export async function offerAutostart(engine: EngineHandle, mode: string) {
  if (mode === 'stop') return;
  const list = await listMacros(engine);
  const autostart = list.macros.filter(macro => macro.autostart);
  if (!list.canEdit || !autostart.length) return;
  const trusted = (await Promise.all(autostart.map(macro => isTrusted(macro.value)))).every(Boolean);
  if (mode !== 'run' || !trusted) {
    const choice = await openEngineDialog<ConsentProps, ConsentChoice>(engine, await consentDialog(), {
      title: message('Run this document\'s macros?'),
      text: trusted
        ? message('These macros run when the document opens:')
        : message('These macros run when the document opens. Someone else wrote or changed them. Run them only if you trust where the document came from.'),
      names: autostart.map(macro => macro.name),
      runLabel: message('Run macros'),
    });
    if (choice === 'review') return openMacros(engine, autostart[0].guid);
    if (choice !== 'run') return;
    await trustCode(autostart.map(macro => macro.value));
  }
  const outcome = await runAutostartMacros(engine);
  (outcome.results ?? [])
    .filter(result => !result.ok)
    .forEach(result => {
      const name = autostart.find(macro => macro.guid === result.guid)?.name ?? '';
      reportRun(name, {ok: false, error: result.error});
    });
}
