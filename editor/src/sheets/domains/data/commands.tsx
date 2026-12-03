import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  CalculatorIcon,
  ChartIcon,
  ClearFilterIcon,
  ColumnsIcon,
  CopyIcon,
  EraserToolIcon,
  FillColorIcon,
  FilterIcon,
  GroupIcon,
  HideIcon,
  LockIcon,
  MergeDownIcon,
  RefreshLineIcon,
  RowsColumnsIcon,
  ShowIcon,
  SortAscendingIcon,
  SortDescendingIcon,
  TargetIcon,
  TextColorIcon,
  TickSquareIcon,
  TuneIcon,
  UngroupIcon,
  UnlockIcon,
} from '@drime-docs/icons';
import {message, type MessageDescriptor, Trans} from '../../../i18n';
import {ConfirmationDialog} from '../../../ui';
import type {CommandContext, OfficeCommand} from '../../../commands/command';
import {useEditorMode} from '../../../commands/command-context';
import type {EngineHandle} from '../../../engine/engine-context';
import {useEngineValue} from '../../../engine/engine-context';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {useCellInfo} from '../cell-state';
import {useCanEditData, useCanSlice, useFilterState, useIsRange, usePivotName} from './data-state';
import type {ChoiceDialogProps, PasswordDialogProps} from './dialogs/choice-dialog';
import type {PivotTarget} from './dialogs/pivot-dialogs';
import type {SheetFlag} from './dialogs/protect-dialogs';
import type {SeriesValues} from './dialogs/series-dialog';
import type {SortSnapshot} from './dialogs/sort-dialog';
import type {GoalSeekRequest, SolverParams} from './dialogs/what-if-dialogs';
import {choiceDialogs, cleanupDialogs, dropdownDialog, pivotDialogs, protectDialogs, seriesDialog, sortDialog, validationDialog, whatIfDialogs} from './lazy-dialogs';
import type {ValidationValues} from './validation';

type SortKind = 'asc' | 'desc' | 'fill' | 'font';

interface Protection {
  sheet: boolean;
  sheetPassword: boolean;
  workbook: boolean;
  workbookPassword: boolean;
  allowed: Record<SheetFlag, boolean>;
  cellLocked: boolean;
  formulaHidden: boolean;
}

const host = <T,>(engine: EngineHandle, name: string, ...args: unknown[]) => engine.client.host<T>(name, ...args);

async function askChoice(engine: EngineHandle, props: ChoiceDialogProps) {
  const {ChoiceDialog} = await choiceDialogs();
  return openEngineDialog<ChoiceDialogProps, string>(engine, ChoiceDialog, props);
}

export async function askPassword(engine: EngineHandle, props: PasswordDialogProps) {
  const {PasswordDialog} = await choiceDialogs();
  return openEngineDialog<PasswordDialogProps, string>(engine, PasswordDialog, props);
}

async function expandChoice(engine: EngineHandle, title: MessageDescriptor, text: MessageDescriptor, expandLabel: MessageDescriptor, selectedLabel: MessageDescriptor) {
  const result = await host<string>(engine, 'cellSortExpand');
  if (result === 'ask') {
    const choice = await askChoice(engine, {
      title,
      text,
      choices: [
        {value: 'selected', label: selectedLabel},
        {value: 'expand', label: expandLabel, primary: true},
      ],
    });
    return choice ? choice === 'expand' : null;
  }
  if (result === 'locked') {
    const go = await openEngineDialog(engine, ConfirmationDialog, {
      title: <Trans message="Sort the selection only?" />,
      body: <Trans message="There is data next to the selection that you cannot change. Continue with the selected cells only?" />,
      confirm: <Trans message="Continue" />,
    });
    return go ? false : null;
  }
  return result === 'expand';
}

const askSortExpand = (engine: EngineHandle) =>
  expandChoice(
    engine,
    message('Sort'),
    message('The data next to the selection will not be sorted. Expand the selection to include it, or sort only the selected cells?'),
    message('Expand and sort'),
    message('Sort selected cells'),
  );

async function sortRange({engine}: CommandContext, kind: SortKind) {
  const expand = await askSortExpand(engine);
  if (expand !== null) await host(engine, 'cellSort', kind, expand);
}

async function customSort({engine}: CommandContext) {
  const expand = await askSortExpand(engine);
  if (expand === null) return;
  const {SortDialog} = await sortDialog();
  const snapshot = await host<SortSnapshot | null>(engine, 'cellSortOpen', expand);
  if (snapshot) await openEngineDialog(engine, SortDialog, {snapshot});
}

async function openValidation({engine}: CommandContext) {
  const {ValidationDialog} = await validationDialog();
  let opened = await host<{status: string; props?: ValidationValues}>(engine, 'cellValidationOpen');
  if (opened.status === 'mixed') {
    const go = await openEngineDialog(engine, ConfirmationDialog, {
      title: <Trans message="Replace the rules?" />,
      body: <Trans message="The selection contains more than one type of validation. Erase the current rules and continue?" />,
      confirm: <Trans message="Erase and continue" />,
    });
    if (!go) return;
    opened = await host(engine, 'cellValidationOpen', null);
  } else if (opened.status === 'extend') {
    const choice = await askChoice(engine, {
      title: message('Extend the rule?'),
      text: message('Some selected cells have no validation rule. Extend the rule to these cells?'),
      choices: [
        {value: 'no', label: message('No')},
        {value: 'yes', label: message('Extend'), primary: true},
      ],
    });
    if (!choice) return;
    opened = await host(engine, 'cellValidationOpen', choice === 'yes');
  }
  if (!opened.props) return;
  const saved = await openEngineDialog(engine, ValidationDialog, {initial: opened.props});
  if (!saved) void host(engine, 'cellValidationCancel');
}

async function removeDuplicates({engine}: CommandContext) {
  const expand = await expandChoice(
    engine,
    message('Remove duplicates'),
    message('The data next to the selection will not be checked. Expand the selection to include it, or use only the selected cells?'),
    message('Expand'),
    message('Selected cells only'),
  );
  if (expand === null) return;
  const {DuplicatesDialog} = await cleanupDialogs();
  const initial = await host<{hasHeaders: boolean; columns: {name: string; checked: boolean}[]} | null>(engine, 'cellDuplicatesOpen', expand);
  if (initial) await openEngineDialog(engine, DuplicatesDialog, {initial});
}

async function group({engine, call}: CommandContext, ungroup: boolean, rows?: boolean) {
  const target = rows ?? (await call<boolean | null | undefined>('asc_checkAddGroup', ungroup || undefined));
  let byRows = target;
  if (rows === undefined && target === null) {
    const choice = await askChoice(engine, {
      title: ungroup ? message('Ungroup') : message('Group'),
      text: ungroup ? message('Ungroup rows or columns?') : message('Group rows or columns?'),
      choices: [
        {value: 'columns', label: message('Columns')},
        {value: 'rows', label: message('Rows'), primary: true},
      ],
    });
    if (!choice) return;
    byRows = choice === 'rows';
  }
  if (byRows === undefined) return;
  if (rows !== undefined && (await call('asc_checkAddGroup', ungroup || undefined)) === undefined) return;
  await call(ungroup ? 'asc_ungroup' : 'asc_group', !!byRows);
}

async function fillSeries({engine}: CommandContext) {
  const {SeriesDialog} = await seriesDialog();
  const initial = await host<SeriesValues | null>(engine, 'cellSeriesOpen');
  if (initial) await openEngineDialog(engine, SeriesDialog, {initial});
}

async function goalSeek({engine, call}: CommandContext) {
  const {GoalSeekDialog, GoalSeekStatusDialog} = await whatIfDialogs();
  const cell = await host<string>(engine, 'cellActiveRange');
  const request = await openEngineDialog<{cell: string}, GoalSeekRequest>(engine, GoalSeekDialog, {cell});
  if (!request) return;
  engine.store.set('asc_onGoalSeekStop', undefined);
  await call('asc_StartGoalSeek', request.cell, request.value.replace(',', '.'), request.changing);
  await openEngineDialog(engine, GoalSeekStatusDialog, {});
}

export async function openSolver({engine}: Pick<CommandContext, 'engine'>) {
  const {SolverDialog} = await whatIfDialogs();
  const initial = await host<SolverParams | null>(engine, 'cellSolverOpen');
  if (!initial) return;
  const started = await openEngineDialog(engine, SolverDialog, {initial});
  if (!started) void host(engine, 'cellSolverClose');
}

async function protectSheet({engine}: CommandContext) {
  const state = await host<Protection>(engine, 'cellProtection');
  if (state.sheet) {
    const password = state.sheetPassword ? await askPassword(engine, {title: message('Unprotect sheet'), confirm: message('Unprotect')}) : '';
    if (password === undefined) return;
    await host(engine, 'cellUnprotectSheet', password);
    return;
  }
  const {ProtectSheetDialog} = await protectDialogs();
  const result = await openEngineDialog<{allowed: Record<SheetFlag, boolean>}, {password: string; allowed: Record<SheetFlag, boolean>}>(engine, ProtectSheetDialog, {allowed: state.allowed});
  if (result) await host(engine, 'cellProtectSheet', result.password, result.allowed);
}

async function protectWorkbook({engine}: CommandContext) {
  const state = await host<Protection>(engine, 'cellProtection');
  if (state.workbook) {
    const password = state.workbookPassword ? await askPassword(engine, {title: message('Unprotect workbook'), confirm: message('Unprotect')}) : '';
    if (password === undefined) return;
    await host(engine, 'cellUnprotectWorkbook', password);
    return;
  }
  const password = await askPassword(engine, {
    title: message('Protect workbook structure'),
    text: message('Prevents adding, moving, renaming, hiding and deleting sheets.'),
    confirm: message('Protect'),
    repeat: true,
    optional: true,
  });
  if (password !== undefined) await host(engine, 'cellProtectWorkbook', password);
}

async function createPivot({engine, open}: CommandContext) {
  const {CreatePivotDialog} = await pivotDialogs();
  const options = await host<{range: string; sheetName: string}>(engine, 'cellPivotCreateOptions');
  const target = await openEngineDialog<{range: string; sheetName: string}, PivotTarget>(engine, CreatePivotDialog, options);
  if (!target) return;
  await host(engine, 'cellPivotInsert', target.source, target.newSheet, target.target);
  open('panel:pivot');
}

async function insertSlicer({engine}: CommandContext) {
  const fields = await host<string[]>(engine, 'cellSlicerFields');
  if (!fields.length) return;
  const {SlicerDialog} = await pivotDialogs();
  const names = await openEngineDialog<{fields: string[]}, string[]>(engine, SlicerDialog, {fields});
  if (names?.length) await host(engine, 'cellInsertSlicers', names);
}

const useEditData = () => ({enabled: useCanEditData()});

const both = (editable: boolean, condition: boolean) => ({enabled: editable && condition});

function useProtection() {
  return useEngineValue('cell:protection', args => (args[0] as Protection | undefined) ?? null, null);
}

const sortIcon = (kind: SortKind) => (kind === 'desc' ? <SortDescendingIcon size="sm" /> : <SortAscendingIcon size="sm" />);

export const DATA_COMMANDS: OfficeCommand[] = [
  ...(['asc', 'desc'] as const).map(
    (kind): OfficeCommand => ({
      id: `data.sort-sheet-${kind}`,
      label: kind === 'asc' ? message('Sort sheet A to Z') : message('Sort sheet Z to A'),
      icon: sortIcon(kind),
      edits: true,
      upstream: 'Toolbar.onSortType',
      useCommandState: useEditData,
      run: ({engine}) => host(engine, 'cellSort', kind, true),
    }),
  ),
  ...(['asc', 'desc', 'fill', 'font'] as const).map(
    (kind): OfficeCommand => ({
      id: `data.sort-range-${kind}`,
      label:
        kind === 'asc'
          ? message('Sort range A to Z')
          : kind === 'desc'
            ? message('Sort range Z to A')
            : kind === 'fill'
              ? message('Selected cell color on top')
              : message('Selected text color on top'),
      icon: kind === 'asc' || kind === 'desc' ? sortIcon(kind) : kind === 'fill' ? <FillColorIcon size="sm" /> : <TextColorIcon size="sm" />,
      edits: true,
      upstream: kind === 'asc' || kind === 'desc' ? 'Toolbar.onSortType' : 'DocumentHolder.onSortCells',
      useCommandState: () => both(useCanEditData(), useIsRange() || kind === 'fill' || kind === 'font'),
      run: context => sortRange(context, kind),
    }),
  ),
  {
    id: 'data.sort-custom',
    label: message('Advanced range sorting…'),
    icon: <TuneIcon size="sm" />,
    edits: true,
    upstream: 'DataTab.onCustomSort',
    useCommandState: useEditData,
    run: context => customSort(context),
  },
  {
    id: 'data.filter-toggle',
    label: message('Create a filter'),
    icon: <FilterIcon size="sm" />,
    edits: true,
    shortcut: {key: 'L', mod: true, shift: true},
    upstream: 'Toolbar.onAutoFilter',
    useCommandState: () => {
      const filter = useFilterState();
      const editable = useCanEditData();
      const pivot = usePivotName() !== null;
      const multi = useCellInfo(info => !!info.Multiselect, false);
      return {
        enabled: editable && filter.on !== null && !filter.slicer && !pivot && !multi,
        checked: filter.on === true,
        label: filter.on ? message('Remove filter') : undefined,
      };
    },
    run: ({engine}) => host(engine, 'cellFilterToggle'),
  },
  {
    id: 'data.filter-clear',
    label: message('Clear all filters'),
    icon: <ClearFilterIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onClearFilter',
    useCommandState: () => both(useCanEditData(), useFilterState().applied),
    run: ({engine}) => host(engine, 'cellFilterClearAll'),
  },
  {
    id: 'data.filter-reapply',
    label: message('Reapply filters'),
    icon: <RefreshLineIcon size="sm" />,
    edits: true,
    upstream: 'DocumentHolder.onReapply',
    useCommandState: () => both(useCanEditData(), useFilterState().applied),
    run: ({engine}) => host(engine, 'cellFilterReapply'),
  },
  ...(['value', 'fill', 'font'] as const).map(
    (kind): OfficeCommand => ({
      id: `data.filter-by-${kind}`,
      label: kind === 'value' ? message("Filter by the selected cell's value") : kind === 'fill' ? message("Filter by the selected cell's color") : message("Filter by the selected cell's text color"),
      icon: kind === 'value' ? <FilterIcon size="sm" /> : kind === 'fill' ? <FillColorIcon size="sm" /> : <TextColorIcon size="sm" />,
      edits: true,
      upstream: 'DocumentHolder.onFilterCells',
      useCommandState: () => both(useCanEditData(), useFilterState().on !== null),
      run: ({engine}) => host(engine, 'cellFilterByCell', kind),
    }),
  ),
  {
    id: 'data.slicer',
    label: message('Add a slicer'),
    icon: <TuneIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onInsertSlicer',
    useCommandState: () => both(useCanEditData(), useCanSlice()),
    run: context => insertSlicer(context),
  },
  {
    id: 'data.protect-sheet',
    label: message('Protect sheet…'),
    icon: <LockIcon size="sm" />,
    upstream: 'WBProtection.onSheetClick',
    useCommandState: () => ({enabled: useEditorMode() !== 'view', label: useProtection()?.sheet ? message('Unprotect sheet…') : undefined}),
    run: context => protectSheet(context),
  },
  {
    id: 'data.protect-workbook',
    label: message('Protect workbook structure…'),
    icon: <LockIcon size="sm" />,
    upstream: 'WBProtection.onWorkbookClick',
    useCommandState: () => ({enabled: useEditorMode() !== 'view', label: useProtection()?.workbook ? message('Unprotect workbook structure…') : undefined}),
    run: context => protectWorkbook(context),
  },
  {
    id: 'data.protect-ranges',
    label: message('Ranges people may edit…'),
    icon: <UnlockIcon size="sm" />,
    upstream: 'WBProtection.onAllowRangesClick',
    useCommandState: () => ({enabled: useEditorMode() !== 'view'}),
    run: async ({engine}) => openEngineDialog(engine, (await protectDialogs()).ProtectedRangesDialog, {}),
  },
  {
    id: 'data.lock-cell',
    label: message('Lock cells'),
    icon: <LockIcon size="sm" />,
    edits: true,
    upstream: 'WBProtection.onCellCheck',
    useCommandState: () => {
      const locked = useCellInfo(info => (info.Xfs as {Locked?: boolean} | undefined)?.Locked !== false, true);
      return {checked: locked, enabled: useCanEditData()};
    },
    run: ({engine, call}) => {
      const info = engine.store.get('asc_onSelectionChanged')?.[0] as {Xfs?: {Locked?: boolean}} | undefined;
      return call('asc_setCellLocked', info?.Xfs?.Locked === false);
    },
  },
  {
    id: 'data.hide-formula',
    label: message('Hide formulas'),
    icon: <HideIcon size="sm" />,
    edits: true,
    upstream: 'WBProtection.onCellCheck',
    useCommandState: () => {
      const hidden = useCellInfo(info => !!(info.Xfs as {Hidden?: boolean} | undefined)?.Hidden, false);
      return {checked: hidden, enabled: useCanEditData()};
    },
    run: ({engine, call}) => {
      const info = engine.store.get('asc_onSelectionChanged')?.[0] as {Xfs?: {Hidden?: boolean}} | undefined;
      return call('asc_setCellHiddenFormulas', !info?.Xfs?.Hidden);
    },
  },
  {
    id: 'data.stats',
    label: message('Column statistics'),
    icon: <ChartIcon size="sm" />,
    upstream: 'Statusbar.onSelectionMathChanged',
    run: ({open}) => open('panel:column-stats'),
  },
  {
    id: 'data.validation',
    label: message('Data validation'),
    icon: <TickSquareIcon size="sm" />,
    edits: true,
    upstream: 'DataTab.onDataValidation',
    useCommandState: useEditData,
    run: context => openValidation(context),
  },
  {
    id: 'data.dropdown',
    label: message('Dropdown'),
    icon: <TickSquareIcon size="sm" />,
    edits: true,
    upstream: 'DataTab.onDataValidation',
    useCommandState: useEditData,
    run: async context => (await dropdownDialog()).openDropdown(context),
  },
  {
    id: 'data.remove-duplicates',
    label: message('Remove duplicates'),
    icon: <CopyIcon size="sm" />,
    edits: true,
    upstream: 'DataTab.onRemoveDuplicates',
    useCommandState: () => both(useCanEditData(), usePivotName() === null),
    run: context => removeDuplicates(context),
  },
  {
    id: 'data.text-to-columns',
    label: message('Split text to columns'),
    icon: <ColumnsIcon size="sm" />,
    edits: true,
    upstream: 'DataTab.onTextToColumn',
    useCommandState: () => both(useCanEditData(), !useCellInfo(info => !!info.Multiselect, false)),
    run: async ({engine}) => openEngineDialog(engine, (await cleanupDialogs()).TextToColumnsDialog, {}),
  },
  {
    id: 'data.group',
    label: message('Group…'),
    icon: <GroupIcon size="sm" />,
    edits: true,
    shortcut: {key: 'ArrowRight', alt: true, shift: true},
    upstream: 'DataTab.onGroup',
    useCommandState: useEditData,
    run: context => group(context, false),
  },
  {
    id: 'data.ungroup',
    label: message('Ungroup…'),
    icon: <UngroupIcon size="sm" />,
    edits: true,
    shortcut: {key: 'ArrowLeft', alt: true, shift: true},
    upstream: 'DataTab.onUngroup',
    useCommandState: useEditData,
    run: context => group(context, true),
  },
  ...([
    ['data.group-rows', message('Group rows'), false, true],
    ['data.group-columns', message('Group columns'), false, false],
    ['data.ungroup-rows', message('Ungroup rows'), true, true],
    ['data.ungroup-columns', message('Ungroup columns'), true, false],
  ] as const).map(
    ([id, label, ungroup, rows]): OfficeCommand => ({
      id,
      label,
      icon: ungroup ? <UngroupIcon size="sm" /> : <GroupIcon size="sm" />,
      edits: true,
      upstream: ungroup ? 'DataTab.onUngroup' : 'DataTab.onGroup',
      useCommandState: useEditData,
      run: context => group(context, ungroup, rows),
    }),
  ),
  {
    id: 'data.show-detail',
    label: message('Show detail'),
    icon: <ShowIcon size="sm" />,
    edits: true,
    upstream: 'DataTab.onShowClick',
    useCommandState: useEditData,
    run: ({call}) => call('asc_changeGroupDetails', true),
  },
  {
    id: 'data.hide-detail',
    label: message('Hide detail'),
    icon: <HideIcon size="sm" />,
    edits: true,
    upstream: 'DataTab.onHideClick',
    useCommandState: useEditData,
    run: ({call}) => call('asc_changeGroupDetails', false),
  },
  {
    id: 'data.clear-outline',
    label: message('Clear outline'),
    icon: <EraserToolIcon size="sm" />,
    edits: true,
    upstream: 'DataTab.onUngroup',
    useCommandState: useEditData,
    run: ({call}) => call('asc_clearOutline'),
  },
  {
    id: 'data.summary-below',
    label: message('Summary rows below detail'),
    icon: <ArrowDownIcon size="sm" />,
    edits: true,
    upstream: 'DataTab.onGroupSettings',
    useCommandState: () => ({enabled: useCanEditData(), checked: useEngineValue('cell:group-summary', args => !!(args[0] as {below?: boolean} | undefined)?.below, true)}),
    run: async ({engine, call}) => {
      const below = !!(await call('asc_getGroupSummaryBelow'));
      await call('asc_setGroupSummary', !below, false);
      engine.store.set('cell:group-summary', {below: !below, right: !!(await call('asc_getGroupSummaryRight'))});
    },
  },
  {
    id: 'data.summary-right',
    label: message('Summary columns right of detail'),
    icon: <ArrowRightIcon size="sm" />,
    edits: true,
    upstream: 'DataTab.onGroupSettings',
    useCommandState: () => ({enabled: useCanEditData(), checked: useEngineValue('cell:group-summary', args => !!(args[0] as {right?: boolean} | undefined)?.right, true)}),
    run: async ({engine, call}) => {
      const right = !!(await call('asc_getGroupSummaryRight'));
      await call('asc_setGroupSummary', !right, true);
      engine.store.set('cell:group-summary', {below: !!(await call('asc_getGroupSummaryBelow')), right: !right});
    },
  },
  {
    id: 'data.pivot-create',
    label: message('Pivot table'),
    icon: <RowsColumnsIcon size="sm" />,
    edits: true,
    upstream: 'PivotTable.onCreateClick',
    useCommandState: () => ({enabled: useCanEditData()}),
    run: context => (pivotUnderSelection(context.engine) ? context.open('panel:pivot') : createPivot(context)),
  },
  {
    id: 'data.pivot-panel',
    label: message('Pivot table editor'),
    icon: <RowsColumnsIcon size="sm" />,
    upstream: 'PivotTable.onPivotSettings',
    useCommandState: () => ({enabled: usePivotName() !== null}),
    run: ({open}) => open('panel:pivot'),
  },
  {
    id: 'data.pivot-refresh-all',
    label: message('Refresh all pivot tables'),
    edits: true,
    upstream: 'PivotTable.onRefreshAll',
    useCommandState: useEditData,
    run: ({call}) => call('asc_refreshAllPivots'),
  },
  {
    id: 'data.goal-seek',
    label: message('Goal seek…'),
    icon: <TargetIcon size="sm" />,
    edits: true,
    upstream: 'DataTab.onGoalSeek',
    useCommandState: useEditData,
    run: context => goalSeek(context),
  },
  {
    id: 'data.solver',
    label: message('Solver…'),
    icon: <CalculatorIcon size="sm" />,
    edits: true,
    upstream: 'DataTab.onSolver',
    useCommandState: useEditData,
    run: context => openSolver(context),
  },
  ...([
    ['data.fill-down', message('Fill down'), 'fillDown'],
    ['data.fill-right', message('Fill right'), 'fillRight'],
    ['data.fill-up', message('Fill up'), 'fillUp'],
    ['data.fill-left', message('Fill left'), 'fillLeft'],
  ] as const).map(
    ([id, label, type]): OfficeCommand => ({
      id,
      label,
      icon: {fillDown: <ArrowDownIcon size="sm" />, fillRight: <ArrowRightIcon size="sm" />, fillUp: <ArrowUpIcon size="sm" />, fillLeft: <ArrowLeftIcon size="sm" />}[type],
      edits: true,
      shortcut: type === 'fillDown' ? {key: 'D', mod: true} : type === 'fillRight' ? {key: 'R', mod: true} : undefined,
      upstream: 'Toolbar.onFillNumMenu',
      useCommandState: useEditData,
      run: ({engine}) => host(engine, 'cellFillCells', type),
    }),
  ),
  {
    id: 'data.fill-series',
    label: message('Series…'),
    icon: <MergeDownIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onFillNumMenu',
    useCommandState: useEditData,
    run: context => fillSeries(context),
  },
];

function pivotUnderSelection(engine: EngineHandle) {
  const info = engine.store.get('asc_onSelectionChanged')?.[0] as {PivotTableInfo?: unknown} | undefined;
  return !!info?.PivotTableInfo;
}
