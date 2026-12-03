import {ArrowDownIcon, ArrowUpIcon, ChevronDownIcon, ChevronUpIcon, ClearFilterIcon, ConvertIcon, DeleteColumnIcon, DeleteRowIcon, DeleteTableIcon, GroupIcon, InsertColumnLeftIcon, InsertColumnRightIcon, InsertRowAboveIcon, InsertRowBelowIcon, RefreshLineIcon, SelectAllIcon, SelectCellIcon, SelectColumnIcon, SelectRowIcon, SettingsIcon, ShowIcon, SortAscendingIcon, SortDescendingIcon, TableIcon, UngroupIcon} from '@drime-docs/icons';
import {interpolate, message, type MessageDescriptor} from '../../../i18n';
import type {CommandContext, OfficeCommand} from '../../../commands/command';
import {type EngineHandle, useEngineValue} from '../../../engine/engine-context';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {useCellInfo} from '../cell-state';
import {useCanEditData} from './data-state';
import type {PivotAdvanced} from './dialogs/pivot-dialogs';
import {pivotDialogs} from './lazy-dialogs';
import {SUMMARIZE} from './pivot-options';

interface PivotContext {
  pivotIndex: number;
  dataIndex: number;
  field: string | null;
  source: string | null;
  subtotal: number | null;
  showDataAs: number | null;
  grandTotal: boolean;
  canGroup: boolean;
  canExpand: boolean;
  canShowDetails: boolean;
  canSort: boolean;
  filtered: boolean;
}

function usePivotContext(): PivotContext | null {
  return useEngineValue('cell:pivot-context', args => (args[0] as PivotContext | null | undefined) ?? null, null);
}

const pivotAction = (engine: EngineHandle, action: string, value?: unknown) => engine.client.host('cellPivotContextAction', action, value);

function useTableFlag(flag: string) {
  return useCellInfo(info => !!(info.FormatTableInfo as Record<string, unknown> | null | undefined)?.[flag], false);
}

function tableCommand(id: string, label: MessageDescriptor, action: string, option: string | undefined, flag: string | null, upstream: string, icon: JSX.Element): OfficeCommand {
  return {
    id,
    label,
    icon,
    edits: true,
    upstream,
    useCommandState: () => {
      const editable = useCanEditData();
      const inTable = useCellInfo(info => !!info.FormatTableInfo, false);
      const allowed = useTableFlag(flag ?? 'TableName');
      return {enabled: editable && inTable && (flag === null || allowed)};
    },
    run: ({engine}) => engine.client.host('cellTableAction', action, option),
  };
}

function pivotCommand(id: string, label: MessageDescriptor, run: (context: CommandContext, pivot: PivotContext | null, value?: unknown) => unknown, ready: (pivot: PivotContext) => boolean, upstream: string, icon?: JSX.Element): OfficeCommand {
  return {
    id,
    label,
    icon,
    edits: true,
    upstream,
    useCommandState: () => {
      const editable = useCanEditData();
      const pivot = usePivotContext();
      return {enabled: editable && !!pivot && ready(pivot)};
    },
    run: (context, value) => run(context, context.engine.store.get('cell:pivot-context')?.[0] as PivotContext | null, value),
  };
}

async function openPivotSettings({engine}: CommandContext) {
  const {PivotAdvancedDialog} = await pivotDialogs();
  const info = await engine.client.host<PivotAdvanced | null>('cellPivotInfo');
  if (info) await openEngineDialog(engine, PivotAdvancedDialog, {initial: info});
}

async function openFieldSettings({engine}: CommandContext, pivot: PivotContext | null) {
  if (!pivot) return;
  const {PivotFieldDialog, ValueFieldDialog} = await pivotDialogs();
  return pivot.dataIndex > -1 ? openEngineDialog(engine, ValueFieldDialog, {position: pivot.dataIndex}) : openEngineDialog(engine, PivotFieldDialog, {index: pivot.pivotIndex});
}

export const CONTEXT_COMMANDS: OfficeCommand[] = [
  tableCommand('data.table-insert-row-above', message('Table row above'), 'insert', 'InsertTableRowAbove', 'IsInsertRowAbove', 'DocumentHolder.onInsertEntire', <InsertRowAboveIcon size="sm" />),
  tableCommand('data.table-insert-row-below', message('Table row below'), 'insert', 'InsertTableRowBelow', 'IsInsertRowBelow', 'DocumentHolder.onInsertEntire', <InsertRowBelowIcon size="sm" />),
  tableCommand('data.table-insert-column-left', message('Table column to the left'), 'insert', 'InsertTableColLeft', 'IsInsertColumnLeft', 'DocumentHolder.onInsertEntire', <InsertColumnLeftIcon size="sm" />),
  tableCommand('data.table-insert-column-right', message('Table column to the right'), 'insert', 'InsertTableColRight', 'IsInsertColumnRight', 'DocumentHolder.onInsertEntire', <InsertColumnRightIcon size="sm" />),
  tableCommand('data.table-delete-rows', message('Table rows'), 'delete', 'DeleteRows', 'IsDeleteRow', 'DocumentHolder.onDeleteEntire', <DeleteRowIcon size="sm" />),
  tableCommand('data.table-delete-columns', message('Table columns'), 'delete', 'DeleteColumns', 'IsDeleteColumn', 'DocumentHolder.onDeleteEntire', <DeleteColumnIcon size="sm" />),
  tableCommand('data.table-delete-table', message('Entire table'), 'delete', 'DeleteTable', 'IsDeleteTable', 'DocumentHolder.onDeleteEntire', <DeleteTableIcon size="sm" />),
  tableCommand('data.table-select-row', message('Table row'), 'select', 'row', null, 'DocumentHolder.onSelectTable', <SelectRowIcon size="sm" />),
  tableCommand('data.table-select-column', message('Entire column'), 'select', 'column', null, 'DocumentHolder.onSelectTable', <SelectColumnIcon size="sm" />),
  tableCommand('data.table-select-column-data', message('Column data'), 'select', 'dataColumn', null, 'DocumentHolder.onSelectTable', <SelectCellIcon size="sm" />),
  tableCommand('data.table-select-data', message('Table data'), 'select', 'data', null, 'DocumentHolder.onSelectTable', <SelectAllIcon size="sm" />),
  tableCommand('data.table-select-all', message('Entire table'), 'select', 'all', null, 'DocumentHolder.onSelectTable', <TableIcon size="sm" />),
  tableCommand('data.table-convert', message('Convert to range'), 'convert', undefined, null, 'TableDesignTab.onConvertToRange', <ConvertIcon size="sm" />),

  pivotCommand('data.pivot-refresh', message('Refresh'), ({engine}) => engine.client.host('cellPivotAction', 'refresh'), () => true, 'DocumentHolder.onPivotRefresh', <RefreshLineIcon size="sm" />),
  pivotCommand('data.pivot-expand', message('Expand'), ({engine}) => pivotAction(engine, 'expand', {all: false, visible: true}), pivot => pivot.canExpand, 'DocumentHolder.onPivotExpandCollapse', <ChevronDownIcon size="sm" />),
  pivotCommand('data.pivot-collapse', message('Collapse'), ({engine}) => pivotAction(engine, 'expand', {all: false, visible: false}), pivot => pivot.canExpand, 'DocumentHolder.onPivotExpandCollapse', <ChevronUpIcon size="sm" />),
  pivotCommand('data.pivot-expand-all', message('Expand entire field'), ({engine}) => pivotAction(engine, 'expand', {all: true, visible: true}), pivot => pivot.canExpand, 'DocumentHolder.onPivotExpandCollapse', <ArrowDownIcon size="sm" />),
  pivotCommand('data.pivot-collapse-all', message('Collapse entire field'), ({engine}) => pivotAction(engine, 'expand', {all: true, visible: false}), pivot => pivot.canExpand, 'DocumentHolder.onPivotExpandCollapse', <ArrowUpIcon size="sm" />),
  pivotCommand('data.pivot-group', message('Group'), ({engine}) => pivotAction(engine, 'group'), pivot => pivot.canGroup, 'DocumentHolder.onPivotGroup', <GroupIcon size="sm" />),
  pivotCommand('data.pivot-ungroup', message('Ungroup'), ({engine}) => pivotAction(engine, 'ungroup'), pivot => pivot.canGroup, 'DocumentHolder.onPivotUngroup', <UngroupIcon size="sm" />),
  pivotCommand('data.pivot-details', message('Show details'), ({engine}) => pivotAction(engine, 'details'), pivot => pivot.canShowDetails, 'DocumentHolder.onPivotShowDetails', <ShowIcon size="sm" />),
  pivotCommand('data.pivot-sort-asc', message('Sort ascending'), ({engine}) => pivotAction(engine, 'sort', 'asc'), pivot => pivot.canSort, 'DocumentHolder.onSortCells', <SortAscendingIcon size="sm" />),
  pivotCommand('data.pivot-sort-desc', message('Sort descending'), ({engine}) => pivotAction(engine, 'sort', 'desc'), pivot => pivot.canSort, 'DocumentHolder.onSortCells', <SortDescendingIcon size="sm" />),
  pivotCommand('data.pivot-clear-filter', message('Clear filter'), ({engine}) => pivotAction(engine, 'clearFilter'), pivot => pivot.filtered, 'DocumentHolder.onClearFilter', <ClearFilterIcon size="sm" />),
  {
    ...pivotCommand('data.pivot-remove-field', message('Remove field'), ({engine}) => pivotAction(engine, 'remove'), pivot => pivot.dataIndex > -1 || pivot.pivotIndex > -1, 'DocumentHolder.onPivotRemoveField'),
    useCommandState: () => {
      const editable = useCanEditData();
      const pivot = usePivotContext();
      const label = pivot?.grandTotal && pivot.dataIndex > -1 ? message('Remove grand total') : pivot?.field ? message('Remove ":field"', {values: {field: pivot.field}}) : undefined;
      return {enabled: editable && !!pivot && (pivot.dataIndex > -1 || pivot.pivotIndex > -1), label};
    },
  },
  {
    ...pivotCommand(
      'data.pivot-field-settings',
      message('Field settings…'),
      openFieldSettings,
      pivot => pivot.dataIndex > -1 || pivot.pivotIndex > -1,
      'DocumentHolder.onPivotFieldSettings',
      <SettingsIcon size="sm" />,
    ),
    useCommandState: () => {
      const editable = useCanEditData();
      const pivot = usePivotContext();
      return {enabled: editable && !!pivot && (pivot.dataIndex > -1 || pivot.pivotIndex > -1), label: pivot && pivot.dataIndex > -1 ? message('Value field settings…') : undefined};
    },
  },
  {
    ...pivotCommand('data.pivot-summarize', message('Summarize by'), () => undefined, pivot => pivot.dataIndex > -1 && !pivot.grandTotal, 'DocumentHolder.onPivotSummarize'),
    useCommandState: () => {
      const editable = useCanEditData();
      const pivot = usePivotContext();
      return {enabled: editable && (pivot?.dataIndex ?? -1) > -1};
    },
    run: ({engine}, subtotal: number) => {
      const pivot = engine.store.get('cell:pivot-context')?.[0] as PivotContext | null;
      const label = SUMMARIZE.find(([value]) => value === subtotal)?.[1];
      const t = (descriptor: MessageDescriptor) => engine.host.translate?.(descriptor) ?? descriptor.message;
      const name = label && pivot?.source ? interpolate(t(message(':function of :field')), {function: t(label), field: pivot.source}) : undefined;
      return pivotAction(engine, 'summarize', {subtotal, name});
    },
  },
  pivotCommand('data.pivot-show-as', message('Show values as'), ({engine}, _pivot, showAs) => pivotAction(engine, 'showAs', showAs), pivot => pivot.dataIndex > -1 && !pivot.grandTotal, 'DocumentHolder.onPivotShowAs'),
  pivotCommand('data.pivot-settings', message('Pivot table settings…'), context => openPivotSettings(context), () => true, 'DocumentHolder.onPivotSettings', <SettingsIcon size="sm" />),
];
