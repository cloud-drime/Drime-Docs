import type {ComponentType, ReactNode} from 'react';
import {AutofitIcon, DeleteColumnIcon, DeleteIcon, DeleteRowIcon, DeleteTableIcon, DistributeColumnsIcon, DistributeRowsIcon, EraserToolIcon, FillColorIcon, GridLinesIcon, type IconProps, InsertColumnLeftIcon, InsertColumnRightIcon, InsertRowAboveIcon, InsertRowBelowIcon, MergeCellsIcon, PenIcon, PlusIcon, RepeatHeaderIcon, RowBreakIcon, SettingsIcon, SortAscendingIcon, SortDescendingIcon, SplitCellsIcon, TableFormulaIcon, TableGridIcon, TableToTextIcon, TextHorizontalIcon, TextRotateDownIcon, TextRotateUpIcon, TextToTableIcon, VerticalAlignBottomIcon, VerticalAlignMiddleIcon, VerticalAlignTopIcon} from '@drime-docs/icons';
import {message} from '../../../i18n';
import type {CommandContext, CommandState, OfficeCommand} from '../../../commands/command';
import {useEngineValue} from '../../../engine/engine-context';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {lazyModule} from '../../../shell/deferred';
import {BORDER_POSITIONS} from './border-positions';
import type {CellsAddResult, FormulaResult, FormulaState, TableSize, TableToTextResult, TextToTableResult, TextToTableState} from './table-dialogs';
import type {TablePropertiesProps} from './table-properties-dialog';
import {BORDER_STYLE_EVENT, type BorderStyle, caretBordersOf, DEFAULT_BORDER_STYLE, pickTable, useBorderStyle, useCanInsertTable, type SortProblem, useCurrentBorder, useHasSelectedText, useSortProblem, useTableContextFlag, useTableContextNumber, useTableField} from './table-state';
import {BORDER_SIZES_PT, caretView, cellBorders, cellsBackground, type HexColor, LookFlag, restyleBorders, TABLE_LAYOUT, tableLook, tableProps, TEXT_DIRECTION, VALIGN, type Wire} from './table-wire';

const tableDialogs = lazyModule(() => import('./table-dialogs'));
const propertiesDialog = lazyModule(() => import('./table-properties-dialog'));

export function preloadTableDialogs() {
  tableDialogs.preload();
  propertiesDialog.preload();
}

const useCanEdit = (): CommandState => ({enabled: useTableContextFlag('canEditTable')});
const useCanSelect = (): CommandState => ({enabled: useTableContextFlag('inTable')});
const useCanInsert = (): CommandState => ({enabled: useCanInsertTable()});

function currentTable(engine: CommandContext['engine']): Wire | null {
  return pickTable(engine.store.get('asc_onFocusObject')?.[0]);
}

function currentBorderStyle(engine: CommandContext['engine']): BorderStyle {
  return {...DEFAULT_BORDER_STYLE, ...(engine.store.get(BORDER_STYLE_EVENT)?.[0] as Partial<BorderStyle> | undefined)};
}

function restyle({engine, call}: CommandContext, change: {pt?: number; color?: HexColor}) {
  const style = currentBorderStyle(engine);
  const next = {...style, ...(change.color !== undefined ? {color: change.color} : {}), ...(change.pt ? {pt: change.pt} : {})};
  engine.store.set(BORDER_STYLE_EVENT, next);
  const table = caretView(currentTable(engine), caretBordersOf(engine));
  if (table) void call('tblApply', restyleBorders(table, change, style));
}

function tableCommand(id: string, label: ReturnType<typeof message>, method: string, upstream: string, icon?: ReactNode): OfficeCommand {
  return {id, label, icon, edits: true, upstream, useCommandState: useCanEdit, run: ({call}, value) => void call(method, ...(value === undefined ? [] : [value]))};
}

function selectCommand(id: string, label: ReturnType<typeof message>, method: string): OfficeCommand {
  return {id, label, upstream: 'DocumentHolder.tableSelectText', useCommandState: useCanSelect, run: ({call}) => void call(method)};
}

function valignCommand(id: string, label: ReturnType<typeof message>, value: number, Icon: ComponentType<IconProps>): OfficeCommand {
  return {
    id,
    label,
    icon: <Icon size="sm" />,
    edits: true,
    upstream: 'DocumentHolder.tableCellsVAlign',
    useCommandState: () => ({enabled: useTableContextFlag('canEditTable'), checked: useTableField(table => table.CellsVAlign === value, false)}),
    run: ({call}) => void call('tblApply', tableProps({CellsVAlign: value})),
  };
}

function directionCommand(id: string, label: ReturnType<typeof message>, value: number, Icon: ComponentType<IconProps>): OfficeCommand {
  return {
    id,
    label,
    icon: <Icon size="sm" />,
    edits: true,
    upstream: 'DocumentHolder.tableDirection',
    useCommandState: () => ({enabled: useTableContextFlag('canEditTable'), checked: useTableField(table => table.CellsTextDirection === value, false)}),
    run: ({call}) => void call('tblApply', tableProps({CellsTextDirection: value})),
  };
}

function lookCommand(id: string, label: ReturnType<typeof message>, flag: LookFlag): OfficeCommand {
  return {
    id,
    label,
    edits: true,
    upstream: 'TableSettings.onCheckTemplateChange',
    useCommandState: () => ({enabled: useTableContextFlag('canEditTable'), checked: useTableField(table => !!(table.TableLook as Wire | null)?.[flag], false)}),
    run: ({call, engine}) => {
      const table = currentTable(engine);
      if (table) void call('tblApply', tableLook(table.TableLook, flag, !table.TableLook?.[flag]));
    },
  };
}

function boolTableCommand(id: string, label: ReturnType<typeof message>, field: 'RowsInHeader' | 'CanSplitRow', upstream: string, icon: ReactNode): OfficeCommand {
  return {
    id,
    label,
    icon,
    edits: true,
    upstream,
    useCommandState: () => {
      const editable = useTableContextFlag('canEditTable');
      const value = useTableField<boolean | null>(table => (table[field] === null ? null : !!table[field]), null);
      return {enabled: editable && value !== null, checked: value === true};
    },
    run: ({call, engine}) => {
      const table = currentTable(engine);
      if (table) void call('tblApply', tableProps({[field]: !table[field]}));
    },
  };
}

function borderCommand(position: (typeof BORDER_POSITIONS)[number]): OfficeCommand {
  return {
    id: `tables.border-${position.id}`,
    label: position.label,
    icon: <position.Icon size="sm" />,
    edits: true,
    upstream: 'TableSettings.onBtnBordersClick',
    useCommandState: () => {
      const enabled = useTableContextFlag('canEditTable');
      const {target} = useBorderStyle();
      return {enabled, checked: position.letters !== '' && target === position.letters};
    },
    run: ({call, engine}) => {
      const style = currentBorderStyle(engine);
      if (position.letters) engine.store.set(BORDER_STYLE_EVENT, {...style, target: position.letters});
      void call('tblApply', cellBorders(position.letters, style.pt, style.color));
    },
  };
}

function borderWidthCommand(pt: number): OfficeCommand {
  return {
    id: `tables.border-width-${String(pt).replace('.', '_')}`,
    label: pt === 0 ? message('No borders') : message(':size pt', {values: {size: pt}}),
    edits: true,
    upstream: 'TableSettings.onBorderSizeSelect',
    useCommandState: () => ({enabled: useTableContextFlag('canEditTable'), checked: useCurrentBorder().pt === pt}),
    run: context => restyle(context, {pt}),
  };
}

const SORT_PROBLEMS: Partial<Record<SortProblem, ReturnType<typeof message>>> = {
  comments: message("Can't sort: the rows have comments"),
  merged: message("Can't sort: cells are merged across rows"),
  tracking: message("Can't sort while changes are tracked"),
};

function sortCommand(id: string, label: ReturnType<typeof message>, descending: boolean, icon: ReactNode): OfficeCommand {
  return {
    id,
    label,
    icon,
    edits: true,
    useCommandState: () => {
      const editable = useTableContextFlag('canEditTable');
      const problem = useSortProblem();
      const reason = !descending && problem ? SORT_PROBLEMS[problem] : undefined;
      return {enabled: editable && problem === null, ...(reason ? {label: reason} : {})};
    },
    run: ({engine}) => void engine.client.host('tablesSort', descending),
  };
}

function tableModeCommand(id: string, label: ReturnType<typeof message>, icon: ReactNode, event: string, otherEvent: string, method: string): OfficeCommand {
  return {
    id,
    label,
    icon,
    edits: true,
    upstream: 'Toolbar.onInsertTableClick',
    useCommandState: () => ({enabled: useCanInsertTable(), checked: useEngineValue(event, args => !!args[0], false)}),
    run: ({call, engine}) => {
      const next = !engine.store.get(event)?.[0];
      engine.store.set(event, next);
      if (next) engine.store.set(otherEvent, false);
      void call(method, next);
    },
  };
}

async function openProperties(context: CommandContext) {
  const table = currentTable(context.engine);
  if (!table) return;
  const positions = await context.engine.client.host<TablePropertiesProps['positions']>('tablesPositionValues');
  const result = await openEngineDialog<TablePropertiesProps, Wire>(context.engine, (await propertiesDialog()).TablePropertiesDialog, {table, positions: positions ?? {x: {}, y: {}}});
  if (result) await context.call('tblApply', result);
}

export const TABLE_COMMANDS: OfficeCommand[] = [
  {
    id: 'tables.insert',
    label: message('Insert table'),
    icon: <TableGridIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onTablePickerSelect',
    useCommandState: useCanInsert,
    run: ({engine}, value: TableSize) => void engine.client.host('tablesInsert', value.columns, value.rows),
  },
  {
    id: 'tables.insert-custom',
    label: message('Insert custom table'),
    icon: <GridLinesIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onInsertTableClick',
    useCommandState: useCanInsert,
    run: async ({engine}) => {
      const size = await openEngineDialog<{split?: boolean}, TableSize>(engine, (await tableDialogs()).TableSizeDialog, {});
      if (size) void engine.client.host('tablesInsert', size.columns, size.rows);
    },
  },
  tableModeCommand('tables.draw', message('Draw table'), <PenIcon size="sm" />, 'asc_onTableDrawModeChanged', 'asc_onTableEraseModeChanged', 'SetTableDrawMode'),
  tableModeCommand('tables.erase', message('Erase table'), <EraserToolIcon size="sm" />, 'asc_onTableEraseModeChanged', 'asc_onTableDrawModeChanged', 'SetTableEraseMode'),
  {
    id: 'tables.text-to-table',
    label: message('Convert text to table'),
    icon: <TextToTableIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onInsertTableClick',
    useCommandState: () => {
      const hasText = useHasSelectedText();
      const canInsert = useCanInsertTable();
      return {enabled: hasText && canInsert};
    },
    run: async ({engine}) => {
      const initial = await engine.client.host<TextToTableState | null>('tablesPreConvertText');
      if (!initial) return;
      const result = await openEngineDialog<{initial: TextToTableState}, TextToTableResult>(engine, (await tableDialogs()).TextToTableDialog, {initial});
      if (result) await engine.client.host('tablesConvertText', result);
    },
  },
  {
    id: 'tables.table-to-text',
    label: message('Convert table to text'),
    icon: <TableToTextIcon size="sm" />,
    edits: true,
    upstream: 'TableSettings.onConvertTable',
    useCommandState: useCanEdit,
    run: async ({engine, call}) => {
      const result = await openEngineDialog<object, TableToTextResult>(engine, (await tableDialogs()).TableToTextDialog, {});
      if (result) void call('asc_ConvertTableToText', result.type, result.separator, result.nested);
    },
  },

  selectCommand('tables.select-row', message('Select row'), 'selectRow'),
  selectCommand('tables.select-column', message('Select column'), 'selectColumn'),
  selectCommand('tables.select-cell', message('Select cell'), 'selectCell'),
  selectCommand('tables.select-table', message('Select table'), 'selectTable'),

  tableCommand('tables.insert-row-above', message('Insert row above'), 'addRowAbove', 'TableSettings.onEditClick', <InsertRowAboveIcon size="sm" />),
  tableCommand('tables.insert-row-below', message('Insert row below'), 'addRowBelow', 'TableSettings.onEditClick', <InsertRowBelowIcon size="sm" />),
  tableCommand('tables.insert-column-left', message('Insert column left'), 'addColumnLeft', 'TableSettings.onEditClick', <InsertColumnLeftIcon size="sm" />),
  tableCommand('tables.insert-column-right', message('Insert column right'), 'addColumnRight', 'TableSettings.onEditClick', <InsertColumnRightIcon size="sm" />),
  {
    id: 'tables.insert-several',
    label: message('Several rows/columns'),
    icon: <PlusIcon size="sm" />,
    edits: true,
    upstream: 'DocumentHolder.onCellsAdd',
    useCommandState: useCanEdit,
    run: async ({engine, call}) => {
      const result = await openEngineDialog<object, CellsAddResult>(engine, (await tableDialogs()).CellsAddDialog, {});
      if (!result) return;
      const method = result.row ? (result.before ? 'addRowAbove' : 'addRowBelow') : result.before ? 'addColumnLeft' : 'addColumnRight';
      void call(method, result.count);
    },
  },

  tableCommand('tables.delete-row', message('Delete row'), 'remRow', 'TableSettings.onEditClick', <DeleteRowIcon size="sm" />),
  tableCommand('tables.delete-column', message('Delete column'), 'remColumn', 'TableSettings.onEditClick', <DeleteColumnIcon size="sm" />),
  tableCommand('tables.delete-table', message('Delete table'), 'remTable', 'TableSettings.onEditClick', <DeleteTableIcon size="sm" />),
  {
    id: 'tables.delete-cells',
    label: message('Cells'),
    icon: <DeleteIcon size="sm" />,
    edits: true,
    upstream: 'DocumentHolder.onCellsRemove',
    useCommandState: useCanEdit,
    run: async ({engine, call}) => {
      const choice = await openEngineDialog<object, 'left' | 'row' | 'col'>(engine, (await tableDialogs()).CellsRemoveDialog, {});
      if (choice === 'row') void call('remRow');
      else if (choice === 'col') void call('remColumn');
      else if (choice === 'left') void call('asc_RemoveTableCells');
    },
  },

  {
    id: 'tables.merge',
    label: message('Merge cells'),
    icon: <MergeCellsIcon size="sm" />,
    edits: true,
    upstream: 'DocumentHolder.onTableMerge',
    useCommandState: () => ({enabled: useTableContextFlag('canMerge')}),
    run: ({call}) => void call('MergeCells'),
  },
  {
    id: 'tables.split',
    label: message('Split cell'),
    icon: <SplitCellsIcon size="sm" />,
    edits: true,
    upstream: 'DocumentHolder.onTableSplit',
    useCommandState: () => ({enabled: useTableContextFlag('canSplit')}),
    run: async ({engine, call}) => {
      const size = await openEngineDialog<{split?: boolean}, TableSize>(engine, (await tableDialogs()).TableSizeDialog, {split: true});
      if (size) void call('SplitCell', size.columns, size.rows);
    },
  },
  {
    id: 'tables.unmerge',
    label: message('Unmerge cells'),
    icon: <SplitCellsIcon size="sm" />,
    edits: true,
    upstream: 'DocumentHolder.onTableSplit',
    useCommandState: () => ({enabled: useTableContextFlag('canUnmerge')}),
    run: ({engine}) => void engine.client.host('tablesUnmerge'),
  },
  sortCommand('tables.sort-ascending', message('Sort table in ascending order'), false, <SortAscendingIcon size="sm" />),
  sortCommand('tables.sort-descending', message('Sort table in descending order'), true, <SortDescendingIcon size="sm" />),
  {
    id: 'tables.pin-header-rows',
    label: message('Pin header up to this row'),
    icon: <RepeatHeaderIcon size="sm" />,
    edits: true,
    upstream: 'TableSettings.onCheckRepeatRowChange',
    useCommandState: () => {
      const editable = useTableContextFlag('canEditTable');
      const pinned = useTableContextNumber('headerRows');
      const row = useTableContextNumber('currentRow');
      return {enabled: editable, checked: pinned > 0 && pinned === row + 1};
    },
    run: ({engine}) => void engine.client.host('tablesPinHeaderRows', true),
  },
  {
    id: 'tables.unpin-header-rows',
    label: message('Unpin header rows'),
    edits: true,
    upstream: 'TableSettings.onCheckRepeatRowChange',
    useCommandState: () => {
      const editable = useTableContextFlag('canEditTable');
      const pinned = useTableContextNumber('headerRows');
      return {enabled: editable && pinned > 0};
    },
    run: ({engine}) => void engine.client.host('tablesPinHeaderRows', false),
  },

  {
    id: 'tables.distribute-rows',
    label: message('Distribute rows'),
    icon: <DistributeRowsIcon size="sm" />,
    edits: true,
    upstream: 'DocumentHolder.onTableDist',
    useCommandState: useCanEdit,
    run: ({call}) => void call('asc_DistributeTableCells', false),
  },
  {
    id: 'tables.distribute-columns',
    label: message('Distribute columns'),
    icon: <DistributeColumnsIcon size="sm" />,
    edits: true,
    upstream: 'DocumentHolder.onTableDist',
    useCommandState: useCanEdit,
    run: ({call}) => void call('asc_DistributeTableCells', true),
  },

  valignCommand('tables.valign-top', message('Top'), VALIGN.top, VerticalAlignTopIcon),
  valignCommand('tables.valign-center', message('Middle'), VALIGN.center, VerticalAlignMiddleIcon),
  valignCommand('tables.valign-bottom', message('Bottom'), VALIGN.bottom, VerticalAlignBottomIcon),
  directionCommand('tables.direction-horizontal', message('Horizontal'), TEXT_DIRECTION.horizontal, TextHorizontalIcon),
  directionCommand('tables.direction-down', message('Rotate text down'), TEXT_DIRECTION.rotateDown, TextRotateDownIcon),
  directionCommand('tables.direction-up', message('Rotate text up'), TEXT_DIRECTION.rotateUp, TextRotateUpIcon),

  boolTableCommand('tables.repeat-header', message('Repeat as header row at the top of each page'), 'RowsInHeader', 'TableSettings.onCheckRepeatRowChange', <RepeatHeaderIcon size="sm" />),
  boolTableCommand('tables.allow-row-break', message('Allow row to break across pages'), 'CanSplitRow', 'TableSettings.onCheckSplitRowChange', <RowBreakIcon size="sm" />),
  {
    id: 'tables.autofit',
    label: message('Automatically resize to fit contents'),
    icon: <AutofitIcon size="sm" />,
    edits: true,
    upstream: 'TableSettings.onCheckAutofitChange',
    useCommandState: () => {
      const editable = useTableContextFlag('canEditTable');
      const layout = useTableField<number | undefined>(table => table.TableLayout, undefined);
      return {enabled: editable && layout !== undefined, checked: layout === TABLE_LAYOUT.autoFit};
    },
    run: ({call, engine}) => {
      const table = currentTable(engine);
      if (table) void call('tblApply', tableProps({TableLayout: table.TableLayout === TABLE_LAYOUT.autoFit ? TABLE_LAYOUT.fixed : TABLE_LAYOUT.autoFit}));
    },
  },

  lookCommand('tables.look-header', message('Header row'), 'FirstRow'),
  lookCommand('tables.look-total', message('Total row'), 'LastRow'),
  lookCommand('tables.look-banded-rows', message('Banded rows'), 'BandHor'),
  lookCommand('tables.look-first-column', message('First column'), 'FirstCol'),
  lookCommand('tables.look-last-column', message('Last column'), 'LastCol'),
  lookCommand('tables.look-banded-columns', message('Banded columns'), 'BandVer'),

  ...BORDER_POSITIONS.map(borderCommand),
  ...BORDER_SIZES_PT.map(borderWidthCommand),
  {
    id: 'tables.border-color',
    label: message('Border color'),
    edits: true,
    upstream: 'TableSettings.onColorsBackSelect',
    useCommandState: useCanEdit,
    run: (context, value: HexColor) => restyle(context, {color: value ?? null}),
  },
  {
    id: 'tables.border-width',
    label: message('Border size'),
    edits: true,
    upstream: 'TableSettings.onBorderSizeSelect',
    useCommandState: useCanEdit,
    run: (context, value: number) => restyle(context, {pt: Number(value)}),
  },
  {
    id: 'tables.shading',
    label: message('Shading'),
    icon: <FillColorIcon size="sm" />,
    edits: true,
    upstream: 'TableSettings.onColorsBackSelect',
    useCommandState: useCanEdit,
    run: ({call}, value: HexColor) => void call('tblApply', cellsBackground(value ?? null)),
  },

  {
    id: 'tables.formula',
    label: message('Add formula'),
    icon: <TableFormulaIcon size="sm" />,
    edits: true,
    upstream: 'TableSettings.onAddFormula',
    useCommandState: useCanEdit,
    run: async ({engine}) => {
      const initial = await engine.client.host<FormulaState>('tablesFormulaState');
      const result = await openEngineDialog<{initial: FormulaState}, FormulaResult>(engine, (await tableDialogs()).TableFormulaDialog, {initial});
      if (result) await engine.client.host('tablesApplyFormula', result.formula, result.format);
    },
  },
  {
    id: 'tables.properties',
    label: message('Table properties'),
    icon: <SettingsIcon size="sm" />,
    edits: true,
    upstream: 'TableSettings.openAdvancedSettings',
    useCommandState: useCanEdit,
    run: context => void openProperties(context),
  },
  {
    id: 'tables.panel',
    label: message('Table settings'),
    icon: <TableGridIcon size="sm" />,
    upstream: 'RightMenu.onInsertTable',
    useCommandState: useCanSelect,
    run: ({open}) => open('panel:table'),
  },
];

