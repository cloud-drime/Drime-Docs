import {
  AlphabetIcon,
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  AutofitIcon,
  ColumnWidthIcon,
  CommentsIcon,
  CopyIcon,
  DeleteColumnIcon,
  DeleteIcon,
  DeleteRowIcon,
  EraserIcon,
  EraserToolIcon,
  FitPageIcon,
  FunctionIcon,
  HideIcon,
  type IconComponent,
  InsertColumnLeftIcon,
  InsertColumnRightIcon,
  InsertRowAboveIcon,
  InsertRowBelowIcon,
  LinkIcon,
  ListIcon,
  MoreCircleIcon,
  PaintRollerIcon,
  PasteIcon,
  PasteSpecialIcon,
  PasteTextIcon,
  RowHeightIcon,
  ScissorsIcon,
  SelectAllIcon,
  SelectCellIcon,
  SelectColumnIcon,
  SelectRowIcon,
  TickSquareIcon,
  UnlinkIcon,
} from '@drime-docs/icons';
import {message, type MessageDescriptor} from '../../../i18n';
import {cmd, type CommandContext, type CommandState, type MenuNode, type OfficeCommand, sep, type ShortcutDef} from '../../../commands/command';
import {lazyModule} from '../../../shell/deferred';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {CopyWarningDialog, copyWarningHidden} from '../../../shell/clipboard-warning';
import type {SheetsDomain} from '../domain';
import {useCanEditCells} from '../cell-state';
import {PASTE_KIND, type SpecialPasteSpec} from './paste';
import {columnCount, columnsText, rowCount, rowsText, type SelectionBounds, useSelectionBounds} from './selection';
import {ResizeTip} from './resize-tip';

const cellsDialogs = lazyModule(() => import('./cells-dialogs'));

const icon = (Icon: IconComponent) => <Icon size="sm" />;
const useEditableState = (): CommandState => ({enabled: useCanEditCells()});

function host(context: CommandContext, method: string, ...args: unknown[]) {
  return context.engine.client.host(method, ...args);
}

interface ClipboardResult {
  ok: boolean;
  pastes: number;
}

const PASTE_SETTLE = 800;

async function settled(context: CommandContext, result: ClipboardResult, paste: boolean) {
  if (result.ok) return true;
  if (!paste) return false;
  await new Promise(resolve => window.setTimeout(resolve, PASTE_SETTLE));
  return (await context.engine.client.host<number>('cellsPasteCount')) > result.pastes;
}

async function warnUnless(context: CommandContext, ok: boolean) {
  if (!ok && !copyWarningHidden()) await openEngineDialog(context.engine, CopyWarningDialog, {});
}

async function clipboard(context: CommandContext, type: 'cut' | 'copy' | 'paste') {
  const result = await context.engine.client.host<ClipboardResult>('cellsClipboard', type);
  await warnUnless(context, await settled(context, result, type === 'paste'));
}

async function pasteSpecial(context: CommandContext, spec: SpecialPasteSpec) {
  const result = await context.engine.client.host<ClipboardResult>('cellsPasteSpecial', spec);
  await warnUnless(context, await settled(context, result, true));
}

function command(
  id: string,
  label: MessageDescriptor,
  run: OfficeCommand['run'],
  extra: Partial<Pick<OfficeCommand, 'icon' | 'shortcut' | 'upstream' | 'useCommandState' | 'edits'>> = {},
): OfficeCommand {
  return {id, label, run, edits: true, useCommandState: useEditableState, ...extra};
}

function countLabel(bounds: SelectionBounds | null, rows: boolean, fallback: MessageDescriptor, one: string, many: string): MessageDescriptor {
  if (!bounds) return fallback;
  const count = rows ? rowCount(bounds) : columnCount(bounds);
  const text = rows ? rowsText(bounds) : columnsText(bounds);
  return message(count > 1 ? many : one, {values: {target: text}});
}

function labelled(label: (bounds: SelectionBounds | null) => MessageDescriptor) {
  return (): CommandState => ({enabled: useCanEditCells(), label: label(useSelectionBounds())});
}

const shortcut = (key: string, extra: Omit<ShortcutDef, 'key'> = {}): ShortcutDef => ({key, mod: true, ...extra});

function insertLabel(bounds: SelectionBounds | null, rows: boolean, single: MessageDescriptor, many: string): MessageDescriptor {
  const count = bounds ? (rows ? rowCount(bounds) : columnCount(bounds)) : 1;
  return count > 1 && count < 1000 ? message(many, {values: {count}}) : single;
}

const COMMANDS: OfficeCommand[] = [
  command('cells.cut', message('Cut'), context => clipboard(context, 'cut'), {icon: icon(ScissorsIcon), shortcut: shortcut('X'), upstream: 'DocumentHolder.onCopyPaste'}),
  {
    id: 'cells.copy',
    label: message('Copy'),
    icon: icon(CopyIcon),
    shortcut: shortcut('C'),
    upstream: 'DocumentHolder.onCopyPaste',
    run: context => clipboard(context, 'copy'),
  },
  command('cells.paste', message('Paste'), context => clipboard(context, 'paste'), {icon: icon(PasteIcon), shortcut: shortcut('V'), upstream: 'DocumentHolder.onCopyPaste'}),
  command('cells.paste-values', message('Value only'), context => pasteSpecial(context, {props: PASTE_KIND.values}), {
    icon: icon(PasteTextIcon),
    shortcut: shortcut('V', {shift: true}),
    upstream: 'DocumentHolder.onSpecialPasteItemClick',
  }),
  command('cells.paste-formatting', message('Formatting only'), context => pasteSpecial(context, {props: PASTE_KIND.formatting}), {
    icon: icon(PaintRollerIcon),
    shortcut: shortcut('V', {alt: true}),
    upstream: 'DocumentHolder.onSpecialPasteItemClick',
  }),
  command('cells.paste-formulas', message('Formula only'), context => pasteSpecial(context, {props: PASTE_KIND.formulas}), {
    icon: icon(FunctionIcon),
    upstream: 'DocumentHolder.onSpecialPasteItemClick',
  }),
  command(
    'cells.paste-special',
    message('More…'),
    async context => {
      const available = (context.engine.store.get('cell:paste-options')?.[0] as {options: number[]} | null)?.options ?? null;
      const {PasteSpecialDialog} = await cellsDialogs();
      const spec = await openEngineDialog<object, SpecialPasteSpec>(context.engine, PasteSpecialDialog, {});
      if (!spec) return;
      if (available && available.includes(spec.props)) await host(context, 'cellsApplySpecialPaste', spec);
      else await pasteSpecial(context, spec);
    },
    {icon: icon(MoreCircleIcon), upstream: 'SpecialPasteDialog'},
  ),
  {
    id: 'cells.select-all',
    label: message('Select all'),
    icon: icon(SelectAllIcon),
    shortcut: shortcut('A'),
    upstream: 'Toolbar.onSelectAll',
    run: ({call}) => void call('asc_EditSelectAll'),
  },
  command('cells.insert-row-above', message('Insert row above'), context => host(context, 'cellsInsert', 'row-above'), {
    icon: icon(InsertRowAboveIcon),
    upstream: 'DocumentHolder.onInsertEntire',
    useCommandState: labelled(bounds => insertLabel(bounds, true, message('Insert row above'), 'Insert :count rows above')),
  }),
  command('cells.insert-row-below', message('Insert row below'), context => host(context, 'cellsInsert', 'row-below'), {
    icon: icon(InsertRowBelowIcon),
    upstream: 'DocumentHolder.onInsertEntire',
    useCommandState: labelled(bounds => insertLabel(bounds, true, message('Insert row below'), 'Insert :count rows below')),
  }),
  command('cells.insert-column-left', message('Insert column to the left'), context => host(context, 'cellsInsert', 'column-left'), {
    icon: icon(InsertColumnLeftIcon),
    upstream: 'DocumentHolder.onInsertEntire',
    useCommandState: labelled(bounds => insertLabel(bounds, false, message('Insert column to the left'), 'Insert :count columns to the left')),
  }),
  command('cells.insert-column-right', message('Insert column to the right'), context => host(context, 'cellsInsert', 'column-right'), {
    icon: icon(InsertColumnRightIcon),
    upstream: 'DocumentHolder.onInsertEntire',
    useCommandState: labelled(bounds => insertLabel(bounds, false, message('Insert column to the right'), 'Insert :count columns to the right')),
  }),
  command('cells.insert-shift-down', message('Cells and shift down'), context => host(context, 'cellsInsert', 'shift-down'), {icon: icon(ArrowDownIcon), upstream: 'DocumentHolder.onInsertCells'}),
  command('cells.insert-shift-right', message('Cells and shift right'), context => host(context, 'cellsInsert', 'shift-right'), {icon: icon(ArrowRightIcon), upstream: 'DocumentHolder.onInsertCells'}),
  command('cells.delete-rows', message('Delete row'), context => host(context, 'cellsDelete', 'rows'), {
    icon: icon(DeleteRowIcon),
    upstream: 'DocumentHolder.onDeleteEntire',
    useCommandState: labelled(bounds => countLabel(bounds, true, message('Delete row'), 'Delete row :target', 'Delete rows :target')),
  }),
  command('cells.delete-columns', message('Delete column'), context => host(context, 'cellsDelete', 'columns'), {
    icon: icon(DeleteColumnIcon),
    upstream: 'DocumentHolder.onDeleteEntire',
    useCommandState: labelled(bounds => countLabel(bounds, false, message('Delete column'), 'Delete column :target', 'Delete columns :target')),
  }),
  command('cells.delete-shift-up', message('Cells and shift up'), context => host(context, 'cellsDelete', 'shift-up'), {icon: icon(ArrowUpIcon), upstream: 'DocumentHolder.onDeleteCells'}),
  command('cells.delete-shift-left', message('Cells and shift left'), context => host(context, 'cellsDelete', 'shift-left'), {icon: icon(ArrowLeftIcon), upstream: 'DocumentHolder.onDeleteCells'}),
  command('cells.clear-contents', message('Contents'), context => host(context, 'cellsClear', 'contents'), {icon: icon(AlphabetIcon), shortcut: {key: 'Del'}, upstream: 'DocumentHolder.onClear'}),
  command('cells.clear-formatting', message('Formatting'), context => host(context, 'cellsClear', 'formatting'), {icon: icon(EraserToolIcon), upstream: 'DocumentHolder.onClear'}),
  command('cells.clear-comments', message('Comments'), context => host(context, 'cellsClear', 'comments'), {icon: icon(CommentsIcon), upstream: 'DocumentHolder.onClear'}),
  command('cells.clear-links', message('Links'), context => host(context, 'cellsClear', 'links'), {icon: icon(UnlinkIcon), upstream: 'DocumentHolder.onClear'}),
  command('cells.clear-validation', message('Data validation'), context => host(context, 'cellsClear', 'validation'), {icon: icon(TickSquareIcon), upstream: 'DataTab.onDataValidation'}),
  command('cells.clear-all', message('All'), context => host(context, 'cellsClear', 'all'), {icon: icon(DeleteIcon), upstream: 'DocumentHolder.onClear'}),
  command('cells.hide-rows', message('Hide row'), context => host(context, 'cellsHide', true), {
    icon: icon(HideIcon),
    upstream: 'DocumentHolder.onEntireHide',
    useCommandState: labelled(bounds => countLabel(bounds, true, message('Hide row'), 'Hide row :target', 'Hide rows :target')),
  }),
  command('cells.hide-columns', message('Hide column'), context => host(context, 'cellsHide', false), {
    icon: icon(HideIcon),
    upstream: 'DocumentHolder.onEntireHide',
    useCommandState: labelled(bounds => countLabel(bounds, false, message('Hide column'), 'Hide column :target', 'Hide columns :target')),
  }),
  command('cells.show-rows', message('Show hidden rows'), (context, spec?: object) => host(context, 'cellsShow', {row: true, ...(spec ?? {})}), {
    upstream: 'DocumentHolder.onEntireShow',
  }),
  command('cells.show-columns', message('Show hidden columns'), (context, spec?: object) => host(context, 'cellsShow', {row: false, ...(spec ?? {})}), {
    upstream: 'DocumentHolder.onEntireShow',
  }),
  command('cells.row-height', message('Specify row height…'), context => askSize(context, true), {icon: icon(RowHeightIcon), upstream: 'DocumentHolder.onSetSize'}),
  command('cells.column-width', message('Specify column width…'), context => askSize(context, false), {icon: icon(ColumnWidthIcon), upstream: 'DocumentHolder.onSetSize'}),
  command('cells.autofit-rows', message('Fit to data'), context => host(context, 'cellsSetSize', {row: true, autofit: true}), {icon: icon(FitPageIcon), upstream: 'DocumentHolder.onSetSize'}),
  command('cells.autofit-columns', message('Fit to data'), context => host(context, 'cellsSetSize', {row: false, autofit: true}), {icon: icon(AutofitIcon), upstream: 'DocumentHolder.onSetSize'}),
  {
    id: 'cells.copy-link',
    label: message('Copy link'),
    icon: icon(CopyIcon),
    upstream: 'DocumentHolder.onCopyHyperlink',
    run: ({engine}) => engine.client.host('cellsCopyLink'),
  },
  command('cells.remove-link', message('Remove link'), ({call}) => void call('asc_removeHyperlink'), {
    icon: icon(LinkIcon),
    upstream: 'DocumentHolder.onDelHyperlink',
  }),
  command(
    'cells.pick-from-list',
    message('Pick from dropdown list'),
    ({call}) => {
      window.setTimeout(() => void call('asc_showAutoComplete'), 10);
    },
    {icon: icon(ListIcon), shortcut: {key: '↓', alt: true}, upstream: 'DocumentHolder.onEntriesList'},
  ),
];

async function askSize(context: CommandContext, row: boolean) {
  const size = await context.engine.client.host<{row: number; column: number; maxRow: number; maxColumn: number}>('cellsSize');
  const {SizeDialog} = await cellsDialogs();
  const value = await openEngineDialog<{row: boolean; value: number; max: number}, number>(context.engine, SizeDialog, {
    row,
    value: row ? size.row : size.column,
    max: row ? size.maxRow : size.maxColumn,
  });
  if (value !== undefined && Number.isFinite(value)) await host(context, 'cellsSetSize', {row, value});
}

export const PASTE_SPECIAL_MENU: MenuNode = {
  type: 'submenu',
  id: 'cells.paste-special-menu',
  label: message('Paste special'),
  icon: icon(PasteSpecialIcon),
  edits: true,
  useEnabled: useCanEditCells,
  items: [cmd('cells.paste-values'), cmd('cells.paste-formatting'), cmd('cells.paste-formulas'), sep, cmd('cells.paste-special')],
};

export const CLEAR_MENU: MenuNode = {
  type: 'submenu',
  id: 'cells.clear',
  label: message('Clear'),
  icon: icon(EraserIcon),
  edits: true,
  useEnabled: useCanEditCells,
  items: [
    cmd('cells.clear-contents'),
    cmd('cells.clear-formatting'),
    cmd('cells.clear-comments'),
    cmd('cells.clear-links'),
    cmd('cells.clear-validation'),
    cmd('cells.clear-all'),
  ],
};

const plain = (id: string, label: MessageDescriptor) => cmd(id, {label});

const INSERT_CELLS_MENU: MenuNode = {
  type: 'submenu',
  id: 'insert.cells',
  label: message('Cells'),
  icon: icon(SelectCellIcon),
  edits: true,
  useEnabled: useCanEditCells,
  items: [plain('cells.insert-shift-right', message('Insert cells and shift right')), plain('cells.insert-shift-down', message('Insert cells and shift down'))],
};

const INSERT_ROWS_MENU: MenuNode = {
  type: 'submenu',
  id: 'insert.rows',
  label: message('Rows'),
  icon: icon(SelectRowIcon),
  edits: true,
  useEnabled: useCanEditCells,
  items: [cmd('cells.insert-row-above'), cmd('cells.insert-row-below')],
};

const INSERT_COLUMNS_MENU: MenuNode = {
  type: 'submenu',
  id: 'insert.columns',
  label: message('Columns'),
  icon: icon(SelectColumnIcon),
  edits: true,
  useEnabled: useCanEditCells,
  items: [cmd('cells.insert-column-left'), cmd('cells.insert-column-right')],
};

const DELETE_CELLS_MENU: MenuNode = {
  type: 'submenu',
  id: 'cells.delete-cells',
  label: message('Delete cells'),
  icon: icon(DeleteIcon),
  edits: true,
  useEnabled: useCanEditCells,
  items: [plain('cells.delete-shift-up', message('Delete cells and shift up')), plain('cells.delete-shift-left', message('Delete cells and shift left'))],
};

export const cellsDomain: SheetsDomain = {
  commands: COMMANDS,
  subscriptions: [{name: 'asc_onSelectionNameChanged', coalesce: true}],
  runtime: ResizeTip,
  preload: cellsDialogs.preload,
  menus: {
    edit: [
      cmd('cells.cut'),
      cmd('cells.copy'),
      cmd('cells.paste'),
      PASTE_SPECIAL_MENU,
      sep,
      cmd('cells.select-all'),
      CLEAR_MENU,
      sep,
      cmd('cells.delete-rows'),
      cmd('cells.delete-columns'),
      DELETE_CELLS_MENU,
    ],
    insert: [INSERT_CELLS_MENU, INSERT_ROWS_MENU, INSERT_COLUMNS_MENU],
  },
};
