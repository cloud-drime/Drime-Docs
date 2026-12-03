import {useEffect, useRef} from 'react';
import {CalculatorIcon, TuneIcon} from '@drime-docs/icons';
import {message} from '../../../i18n';
import {toast} from '../../../ui';
import type {CommandContext, OfficeCommand} from '../../../commands/command';
import {useCommandRunner, useEditorMode} from '../../../commands/command-context';
import {useEngine, useEngineValue} from '../../../engine/engine-context';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {useCellEditing, useCellInfo} from '../cell-state';
import type {CalcSnapshot} from './dialogs/calculated-items-dialog';
import type {PivotGroupState} from './dialogs/pivot-group-dialog';
import {calculatedItemsDialogs, pivotGroupDialog} from './lazy-dialogs';

const SLICER_SELECTION = 8;

function useSlicerSelected() {
  return useCellInfo(info => info.SelectionType === SLICER_SELECTION, false);
}

async function openCalculatedItems({engine}: CommandContext) {
  const {CalculatedItemDialog, CalculatedItemsDialog, calcWarning} = await calculatedItemsDialogs();
  const initial = await engine.client.host<CalcSnapshot | null>('cellPivotCalcOpen');
  if (!initial) return;
  try {
    if (initial.error) {
      toast.danger(calcWarning(initial.error));
      return;
    }
    let snapshot: CalcSnapshot | undefined = initial;
    if (!initial.items.some(item => item.formula)) {
      snapshot = await openEngineDialog<{snapshot: CalcSnapshot}, CalcSnapshot>(engine, CalculatedItemDialog, {snapshot: initial});
      if (!snapshot || !snapshot.items.some(item => item.formula)) return;
    }
    await openEngineDialog(engine, CalculatedItemsDialog, {initial: snapshot});
  } finally {
    await engine.client.host('cellPivotCalcClose');
  }
}

function openSlicerPanel({engine, open}: CommandContext, show?: boolean) {
  const shown = !!engine.store.get('cell:slicer:panel')?.[0];
  if ((show ?? true) !== shown) open('panel:slicer');
}

export const PIVOT_EXTRA_COMMANDS: OfficeCommand[] = [
  {
    id: 'data.pivot-calculated-items',
    label: message('Calculated items…'),
    icon: <CalculatorIcon size="sm" />,
    edits: true,
    upstream: 'PivotTable.onCalculatedClick',
    useCommandState: () => {
      const mode = useEditorMode();
      const editing = useCellEditing();
      const allowed = useEngineValue('cell:pivot-calc', args => !!args[0], false);
      return {enabled: mode !== 'view' && !editing && allowed};
    },
    run: context => openCalculatedItems(context),
  },
  {
    id: 'data.slicer-settings',
    label: message('Slicer settings'),
    icon: <TuneIcon size="sm" />,
    edits: true,
    upstream: 'DocumentHolder.onSlicerAdvanced',
    useCommandState: () => {
      const mode = useEditorMode();
      const slicer = useSlicerSelected();
      return {enabled: mode !== 'view' && slicer};
    },
    run: (context, show?: boolean) => openSlicerPanel(context, show),
  },
];

export function PivotExtrasRuntime() {
  const engine = useEngine();
  const run = useCommandRunner();
  const mode = useEditorMode();
  const slicer = useSlicerSelected();
  const opened = useRef(false);

  useEffect(() => {
    const offGroup = engine.store.subscribe('cell:pivot-group', async () => {
      const initial = engine.store.get('cell:pivot-group')?.[0] as PivotGroupState | undefined;
      if (!initial) return;
      const {PivotGroupDialog} = await pivotGroupDialog();
      if (!(await openEngineDialog(engine, PivotGroupDialog, {initial}))) void engine.client.host('cellPivotGroupCancel');
    });
    const offCalc = engine.store.subscribe('asc_onSelectionChanged', () => {
      const info = engine.store.get('asc_onSelectionChanged')?.[0] as {PivotTableInfo?: unknown} | undefined;
      if (!info?.PivotTableInfo) {
        if (engine.store.get('cell:pivot-calc')?.[0]) engine.store.set('cell:pivot-calc', false);
        return;
      }
      void engine.client.host<boolean>('cellPivotCalcState').then(allowed => engine.store.set('cell:pivot-calc', !!allowed));
    });
    return () => {
      offGroup();
      offCalc();
    };
  }, [engine]);

  useEffect(() => {
    if (mode === 'view') return;
    const shown = !!engine.store.get('cell:slicer:panel')?.[0];
    if (slicer && !shown) {
      opened.current = true;
      run('data.slicer-settings', true);
    } else if (!slicer && shown && opened.current) {
      opened.current = false;
      run('data.slicer-settings', false);
    }
  }, [engine, run, slicer, mode]);

  return null;
}
