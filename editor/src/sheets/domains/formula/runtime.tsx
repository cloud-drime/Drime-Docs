import {useEffect} from 'react';
import {useEngine} from '../../../engine/engine-context';
import {useCommandRunner} from '../../../commands/command-context';
import {lazyComponent, lazyModule} from '../../../shell/deferred';
import {useFormulaCatalogue} from './catalogue';
import type {WizardInfo} from './function-dialogs';
import {useApplyPreferences} from './preferences';
import {RangePickerHost} from './range-picker';

type WizardEvent = ({mode: 'pick'} | ({mode: 'arguments'} & WizardInfo)) & {seq: number};

export const functionDialogs = lazyModule(() => import('./function-dialogs'));
export const FormulaPopups = lazyComponent(() => import('./formula-popups').then(module => module.FormulaPopups));

export function FormulaRuntime() {
  const engine = useEngine();
  const run = useCommandRunner();
  useApplyPreferences(useFormulaCatalogue() !== null);

  useEffect(
    () =>
      engine.client.onLifecycle(event => {
        if (event.type === 'shortcut' && event.id === 'formula.function-dialog') run('formula.function-dialog');
      }),
    [engine, run],
  );

  useEffect(
    () =>
      engine.store.subscribe('cell:formula-wizard', () => {
        const event = engine.store.get('cell:formula-wizard')?.[0] as WizardEvent | undefined;
        if (!event) return;
        void functionDialogs().then(dialogs => (event.mode === 'pick' ? dialogs.runFunctionPicker(engine) : dialogs.runFunctionWizard(engine, event)));
      }),
    [engine],
  );

  return (
    <>
      <FormulaPopups />
      <RangePickerHost />
    </>
  );
}
