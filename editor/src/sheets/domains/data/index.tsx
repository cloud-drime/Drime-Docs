import {useEffect} from 'react';
import {CalculatorIcon, ChevronDownIcon, DeleteIcon, FilterIcon, GroupIcon, LockIcon, MagicWandIcon, MergeDownIcon, PercentIcon, PlusIcon, RowsColumnsIcon, SelectAllIcon, SortAscendingIcon, SortDescendingIcon, TableIcon, TargetIcon} from '@drime-docs/icons';
import {message, type MessageDescriptor, Trans} from '../../../i18n';
import {ConfirmationDialog} from '../../../ui';
import {cmd, type MenuNode, type OfficeCommand, sep} from '../../../commands/command';
import {useEditorMode} from '../../../commands/command-context';
import {type EngineHandle, useEngine} from '../../../engine/engine-context';
import {lazyComponent} from '../../../shell/deferred';
import {openEngineDialog} from '../../../shell/engine-dialog';
import type {SheetsDomain} from '../domain';
import {DATA_COMMANDS, openSolver} from './commands';
import {CONTEXT_COMMANDS} from './context-commands';
import {FilterPopup, FilterPopupHost} from './filter-popup-host';
import {FilterTool} from './filter-tool';
import {preloadDataDialogs, whatIfDialogs} from './lazy-dialogs';
import {ListMenuHost, ListPopover} from './list-menu-host';
import {PIVOT_EXTRA_COMMANDS, PivotExtrasRuntime} from './pivot-extras';
import {SHOW_AS, SUMMARIZE} from './pivot-options';
import {IMPORT_MENU, PROTECT_IMPORT_COMMANDS, ProtectImportRuntime} from './protect-import';

const PivotPanel = lazyComponent(() => import('./pivot-panel').then(module => module.PivotPanel));
const SlicerPanel = lazyComponent(() => import('./slicer-panel').then(module => module.SlicerPanel));
const ColumnStatsPanel = lazyComponent(() => import('./stats-panel').then(module => module.ColumnStatsPanel));

const CALCULATE_ALL = 4;

const COMMANDS: OfficeCommand[] = [
  ...DATA_COMMANDS,
  ...CONTEXT_COMMANDS,
  ...PIVOT_EXTRA_COMMANDS,
  ...PROTECT_IMPORT_COMMANDS,
  {
    id: 'data.recalculate',
    label: message('Recalculate'),
    icon: <CalculatorIcon size="sm" />,
    edits: true,
    shortcut: {key: 'F9'},
    upstream: 'Toolbar.onCalculate',
    useCommandState: () => ({enabled: useEditorMode() !== 'view'}),
    run: ({call}) => void call('asc_calculate', CALCULATE_ALL),
  },
];

const submenu = (id: string, label: MessageDescriptor, icon: JSX.Element | undefined, items: MenuNode[]): MenuNode => ({type: 'submenu', id, label, icon, items});

const PIVOT_MENU: MenuNode[] = [
  cmd('data.pivot-create'),
  cmd('data.pivot-panel'),
  cmd('data.pivot-refresh-all'),
  sep,
  cmd('data.pivot-refresh'),
  submenu('data.pivot-expand-menu', message('Expand or collapse'), <ChevronDownIcon size="sm" />, [cmd('data.pivot-expand'), cmd('data.pivot-collapse'), sep, cmd('data.pivot-expand-all'), cmd('data.pivot-collapse-all')]),
  cmd('data.pivot-group'),
  cmd('data.pivot-ungroup'),
  cmd('data.pivot-details'),
  cmd('data.pivot-calculated-items'),
  sep,
  submenu('data.pivot-summarize-menu', message('Summarize values by'), <CalculatorIcon size="sm" />, SUMMARIZE.map(([value, label]) => cmd('data.pivot-summarize', {value, label}))),
  submenu('data.pivot-show-as-menu', message('Show values as'), <PercentIcon size="sm" />, SHOW_AS.map(([value, label]) => cmd('data.pivot-show-as', {value, label}))),
  cmd('data.pivot-field-settings'),
  cmd('data.pivot-remove-field'),
  sep,
  cmd('data.pivot-settings'),
];

const TABLE_MENU: MenuNode[] = [
  submenu('data.table-insert-menu', message('Insert'), <PlusIcon size="sm" />, [cmd('data.table-insert-row-above'), cmd('data.table-insert-row-below'), cmd('data.table-insert-column-left'), cmd('data.table-insert-column-right')]),
  submenu('data.table-delete-menu', message('Delete'), <DeleteIcon size="sm" />, [cmd('data.table-delete-rows'), cmd('data.table-delete-columns'), cmd('data.table-delete-table')]),
  submenu('data.table-select-menu', message('Select'), <SelectAllIcon size="sm" />, [cmd('data.table-select-row'), cmd('data.table-select-column'), cmd('data.table-select-column-data'), cmd('data.table-select-data'), cmd('data.table-select-all')]),
  sep,
  cmd('data.table-convert'),
];

const DATA_MENU: MenuNode[] = [
  submenu('data.sort-sheet', message('Sort sheet'), <SortAscendingIcon size="sm" />, [cmd('data.sort-sheet-asc'), cmd('data.sort-sheet-desc')]),
  submenu('data.sort-range', message('Sort range'), <SortDescendingIcon size="sm" />, [
    cmd('data.sort-range-asc'),
    cmd('data.sort-range-desc'),
    sep,
    cmd('data.sort-range-fill'),
    cmd('data.sort-range-font'),
    sep,
    cmd('data.sort-custom'),
  ]),
  sep,
  cmd('data.filter-toggle'),
  submenu('data.filter-more', message('Filter options'), <FilterIcon size="sm" />, [
    cmd('data.filter-clear'),
    cmd('data.filter-reapply'),
    sep,
    cmd('data.filter-by-value'),
    cmd('data.filter-by-fill'),
    cmd('data.filter-by-font'),
  ]),
  cmd('data.slicer'),
  cmd('data.slicer-settings'),
  sep,
  submenu('data.protect', message('Protect sheets and ranges'), <LockIcon size="sm" />, [
    cmd('data.protect-sheet'),
    cmd('data.protect-ranges'),
    cmd('data.user-ranges'),
    cmd('data.protect-workbook'),
    sep,
    cmd('data.lock-cell'),
    cmd('data.hide-formula'),
  ]),
  sep,
  cmd('data.stats'),
  cmd('data.validation'),
  submenu('data.cleanup', message('Data cleanup'), <MagicWandIcon size="sm" />, [cmd('data.remove-duplicates')]),
  cmd('data.text-to-columns'),
  sep,
  submenu('data.outline', message('Group and outline'), <GroupIcon size="sm" />, [
    cmd('data.group'),
    cmd('data.ungroup'),
    sep,
    cmd('data.group-rows'),
    cmd('data.group-columns'),
    cmd('data.ungroup-rows'),
    cmd('data.ungroup-columns'),
    sep,
    cmd('data.show-detail'),
    cmd('data.hide-detail'),
    cmd('data.clear-outline'),
    sep,
    cmd('data.summary-below'),
    cmd('data.summary-right'),
  ]),
  submenu('data.pivot', message('Pivot table'), <RowsColumnsIcon size="sm" />, PIVOT_MENU),
  submenu('data.table', message('Table'), <TableIcon size="sm" />, TABLE_MENU),
  submenu('data.what-if', message('What-if analysis'), <TargetIcon size="sm" />, [cmd('data.goal-seek'), cmd('data.solver')]),
  submenu('data.fill', message('Fill'), <MergeDownIcon size="sm" />, [cmd('data.fill-down'), cmd('data.fill-right'), cmd('data.fill-up'), cmd('data.fill-left'), sep, cmd('data.fill-series')]),
  sep,
  IMPORT_MENU,
  cmd('data.external-links'),
  sep,
  cmd('data.recalculate'),
];

async function refreshProtection(engine: EngineHandle) {
  engine.store.set('cell:protection', await engine.client.host('cellProtection'));
}

async function refreshGroupSummary(engine: EngineHandle) {
  const [below, right] = await Promise.all([engine.client.call('asc_getGroupSummaryBelow'), engine.client.call('asc_getGroupSummaryRight')]);
  engine.store.set('cell:group-summary', {below: !!below, right: !!right});
}

function DataRuntime() {
  const engine = useEngine();

  useEffect(() => {
    const offReady = engine.client.onLifecycle(raw => {
      if (raw.type !== 'ready') return;
      void refreshProtection(engine);
      void refreshGroupSummary(engine);
    });
    const sync = () => void refreshProtection(engine);
    const offPivot = engine.store.subscribe('asc_onSelectionChanged', () => {
      const info = engine.store.get('asc_onSelectionChanged')?.[0] as {PivotTableInfo?: unknown} | undefined;
      if (!info?.PivotTableInfo) {
        if (engine.store.get('cell:pivot-context')?.[0]) engine.store.set('cell:pivot-context', null);
        return;
      }
      void engine.client.host('cellPivotContext').then(context => engine.store.set('cell:pivot-context', context));
    });
    const offSheet = engine.store.subscribe('asc_onChangeProtectWorksheet', sync);
    const offBook = engine.store.subscribe('asc_onChangeProtectWorkbook', sync);
    const offActive = engine.store.subscribe('cell:sheets', () => {
      sync();
      void refreshGroupSummary(engine);
    });
    const offTrial = engine.store.subscribe('asc_onSolverTrialDlgOpen', async () => {
      const status = Number(engine.store.get('asc_onSolverTrialDlgOpen')?.[0]);
      const {SOLVER_TRIALS} = await whatIfDialogs();
      const text = SOLVER_TRIALS[status];
      if (!text) return;
      const go = await openEngineDialog(engine, ConfirmationDialog, {title: <Trans message="Show trial solution" />, body: <Trans {...text} />, confirm: <Trans message="Continue" />});
      void engine.client.call(go ? 'asc_ContinueSolver' : 'asc_StopSolver');
    });
    const offResult = engine.store.subscribe('asc_onSolverResultDlgOpen', async () => {
      const status = Number(engine.store.get('asc_onSolverResultDlgOpen')?.[0]);
      const {SolverResultDialog} = await whatIfDialogs();
      const result = await openEngineDialog<{status: number}, {keep: boolean; reopen: boolean}>(engine, SolverResultDialog, {status});
      await engine.client.call('asc_CloseSolver', !!result?.keep);
      if (result?.reopen) await openSolver({engine});
    });
    return () => {
      offReady();
      offPivot();
      offSheet();
      offBook();
      offActive();
      offTrial();
      offResult();
    };
  }, [engine]);

  return (
    <>
      <FilterPopupHost />
      <ListMenuHost />
      <PivotExtrasRuntime />
      <ProtectImportRuntime />
    </>
  );
}

export const dataDomain: SheetsDomain = {
  commands: COMMANDS,
  subscriptions: [
    {name: 'asc_onSelectionChanged', coalesce: true},
    {name: 'asc_onSelectionNameChanged', coalesce: true},
    {name: 'asc_onChangeProtectWorksheet'},
    {name: 'asc_onChangeProtectWorkbook'},
    {name: 'asc_onGoalSeekUpdate'},
    {name: 'asc_onGoalSeekStop'},
    {name: 'asc_onSolverTrialDlgOpen'},
    {name: 'asc_onSolverResultDlgOpen'},
  ],
  tools: {'data.filter': FilterTool},
  panels: {pivot: PivotPanel, 'column-stats': ColumnStatsPanel, slicer: SlicerPanel},
  runtime: DataRuntime,
  preload: () => {
    preloadDataDialogs();
    [FilterPopup, ListPopover, PivotPanel, SlicerPanel, ColumnStatsPanel].forEach(part => part.preload());
  },
  menus: {
    data: DATA_MENU,
    insert: [cmd('data.pivot-create'), cmd('data.dropdown')],
  },
};
