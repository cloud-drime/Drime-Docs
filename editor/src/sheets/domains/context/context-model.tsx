import {useMemo} from 'react';
import {CommentAddIcon, FilterIcon, LinkIcon, PlusIcon, DeleteIcon, ColumnWidthIcon, RowHeightIcon, ShowIcon, HashtagIcon} from '@drime-docs/icons';
import {message, type MessageDescriptor} from '../../../i18n';
import {cmd, type MenuNode, sep} from '../../../commands/command';
import {tidy} from '../../../commands/menu-layout';
import {ContextPanel} from '../../../shell/menus/context-panel';
import {type DrawingKind, drawingKind} from '../../../media/drawing';
import {useCellDrawing} from '../insert/drawings';
import {CLEAR_MENU, PASTE_SPECIAL_MENU} from '../cells';
import {columnsText, parseSelection, rowsText, type SelectionBounds} from '../cells/selection';
import {hasCommand, pick} from './menu-registry';
import {useExtensionContextNodes, withExtensionNodes} from '../../../shell/editor-extensions';

interface HiddenRange {
  name: string;
  start: number;
  end: number;
  count: number;
}

interface HideShowInfo {
  row: boolean;
  all: boolean;
  allHidden: boolean;
  inside: boolean;
  count: number;
  multi: boolean;
  before: HiddenRange | null;
  after: HiddenRange | null;
}

export interface CellMenuSnapshot {
  x: number;
  y: number;
  kind: 'cells' | 'row' | 'column' | 'all' | 'object' | 'text' | 'edit';
  slicer?: boolean;
  view: boolean;
  locked: boolean;
  tableLocked: boolean;
  inTable: boolean;
  inPivot: boolean;
  multi: boolean;
  hyperlink: boolean;
  hyperlinkUrl: string | null;
  comment: boolean;
  filter: {exists: boolean; on: boolean; applied: boolean} | null;
  frozen: boolean;
  hide: HideShowInfo | null;
  sheetLocked: boolean;
}

export interface OpenMenu {
  snapshot: CellMenuSnapshot;
  selection: string;
}

const own = (id: string, extra?: {label?: MessageDescriptor; icon?: JSX.Element; value?: unknown}) => (hasCommand(id) ? [cmd(id, extra)] : []);

const icon = {
  insert: <PlusIcon size="sm" />,
  delete: <DeleteIcon size="sm" />,
  width: <ColumnWidthIcon size="sm" />,
  height: <RowHeightIcon size="sm" />,
  show: <ShowIcon size="sm" />,
  filter: <FilterIcon size="sm" />,
  link: <LinkIcon size="sm" />,
  comment: <CommentAddIcon size="sm" />,
  number: <HashtagIcon size="sm" />,
};

const OTHER = {
  sortAsc: ['data.sort-range-asc'],
  sortDesc: ['data.sort-range-desc'],
  filter: ['data.filter-toggle'],
  reapply: ['data.filter-reapply'],
  conditional: ['format.conditional', 'format.cf-new'],
  dropdown: ['data.dropdown', 'data.validation'],
  range: ['formula.define-name'],
  link: ['insert.link'],
  comment: ['review.add-comment'],
  numberFormat: ['format.number'],
  chartSettings: ['charts.settings'],
};

const DRAWING_SETTINGS: Record<Exclude<DrawingKind, 'chart'>, MessageDescriptor> = {
  image: message('Image settings'),
  shape: message('Shape settings'),
  textart: message('Text art settings'),
};

function objectSettings(snapshot: CellMenuSnapshot, drawing: DrawingKind | null): MenuNode[] {
  const slicer = snapshot.slicer ? own('data.slicer-settings') : [];
  if (slicer.length) return slicer;
  if (drawing === 'chart') return pick(OTHER.chartSettings);
  return drawing ? own('media.settings', {label: DRAWING_SETTINGS[drawing]}) : [];
}

function submenu(id: string, label: MessageDescriptor, items: MenuNode[], iconNode?: JSX.Element): MenuNode[] {
  const visible = tidy(items);
  return visible.length ? [{type: 'submenu', id, label, icon: iconNode, items: visible, edits: true}] : [];
}

const clipboard = (): MenuNode[] => [cmd('cells.cut'), cmd('cells.copy'), cmd('cells.paste')];

function showHidden(hide: HideShowInfo | null, rows: boolean): MenuNode[] {
  if (!hide || hide.row !== rows) return [];
  const id = rows ? 'cells.show-rows' : 'cells.show-columns';
  const nodes: MenuNode[] = [];
  const range = (target: HiddenRange, before: boolean) => {
    const many = target.count > 1;
    const text = rows
      ? many
        ? before ? 'Show rows :target above' : 'Show rows :target below'
        : before ? 'Show row :target above' : 'Show row :target below'
      : many
        ? before ? 'Show columns :target to the left' : 'Show columns :target to the right'
        : before ? 'Show column :target to the left' : 'Show column :target to the right';
    nodes.push(cmd(id, {value: {start: target.start, end: target.end}, label: message(text, {values: {target: target.name}}), icon: icon.show}));
  };
  if (hide.before) range(hide.before, true);
  if (hide.after) range(hide.after, false);
  if (hide.inside) nodes.push(cmd(id, {label: rows ? message('Show hidden rows') : message('Show hidden columns'), icon: icon.show}));
  return nodes;
}

function linkRows(snapshot: CellMenuSnapshot): MenuNode[] {
  if (snapshot.kind !== 'cells' || snapshot.multi) return pick(OTHER.link, {icon: icon.link});
  if (!snapshot.hyperlink) return pick(OTHER.link, {icon: icon.link});
  return [
    ...own('link.open'),
    ...pick(OTHER.link, {label: message('Edit link'), icon: icon.link}),
    ...(snapshot.hyperlinkUrl ? own('cells.copy-link') : []),
    ...own('cells.remove-link'),
  ];
}

function rangeLink(bounds: SelectionBounds | null): MenuNode[] {
  const single = !!bounds && bounds.r1 === bounds.r2 && bounds.c1 === bounds.c2;
  return own('tabs.copy-range-link', {label: single ? message('Copy link to this cell') : message('Copy link to this range')});
}

function tail(snapshot: CellMenuSnapshot, bounds: SelectionBounds | null): MenuNode[] {
  const cells = snapshot.kind === 'cells';
  return [
    sep,
    ...pick(OTHER.conditional),
    ...pick(OTHER.dropdown, {label: message('Dropdown list')}),
    ...(cells && !snapshot.inPivot ? own('cells.pick-from-list') : []),
    sep,
    ...(cells ? pick(OTHER.range, {label: message('Custom range')}) : []),
    sep,
    ...linkRows(snapshot),
    ...rangeLink(bounds),
    ...(!snapshot.comment ? pick(OTHER.comment, {label: message('Comment'), icon: icon.comment}) : []),
    sep,
    ...pick(OTHER.numberFormat, {label: message('Number format'), icon: icon.number}),
  ];
}

function tableRows(snapshot: CellMenuSnapshot): MenuNode[] {
  if (!snapshot.inTable || snapshot.inPivot) return [];
  return [
    ...pick(['data.table-insert-menu'], {label: message('Insert'), icon: icon.insert}),
    ...pick(['data.table-delete-menu'], {label: message('Delete'), icon: icon.delete}),
    ...pick(['data.table-select-menu'], {label: message('Select')}),
  ];
}

function pivotRows(snapshot: CellMenuSnapshot): MenuNode[] {
  if (!snapshot.inPivot) return [];
  return [
    ...own('data.pivot-refresh'),
    ...pick(['data.pivot-expand-menu']),
    ...own('data.pivot-group'),
    ...own('data.pivot-ungroup'),
    ...own('data.pivot-details'),
    ...own('data.pivot-calculated-items'),
    sep,
    ...own('data.pivot-sort-asc'),
    ...own('data.pivot-sort-desc'),
    ...own('data.pivot-clear-filter'),
    sep,
    ...pick(['data.pivot-summarize-menu']),
    ...pick(['data.pivot-show-as-menu']),
    ...own('data.pivot-field-settings'),
    ...own('data.pivot-remove-field'),
    ...own('data.pivot-settings'),
  ];
}

function sortFilter(snapshot: CellMenuSnapshot): MenuNode[] {
  if (snapshot.inPivot) return [];
  const filter = snapshot.filter;
  return [
    ...pick(OTHER.sortAsc, {label: message('Sort ascending')}),
    ...pick(OTHER.sortDesc, {label: message('Sort descending')}),
    ...pick(OTHER.filter, {icon: icon.filter}),
    ...(filter?.applied ? pick(OTHER.reapply) : []),
  ];
}

function cellsMenu(snapshot: CellMenuSnapshot, bounds: SelectionBounds | null): MenuNode[] {
  const insert = submenu('context.insert', message('Insert'), [
    cmd('cells.insert-row-above', {label: message('Row above')}),
    cmd('cells.insert-column-left', {label: message('Column to the left')}),
    cmd('cells.insert-shift-down', {label: message('Cell and shift down')}),
    cmd('cells.insert-shift-right', {label: message('Cell and shift right')}),
  ], icon.insert);
  const remove = submenu('context.delete', message('Delete'), [
    cmd('cells.delete-rows', {label: bounds ? message(bounds.r1 === bounds.r2 ? 'Row :target' : 'Rows :target', {values: {target: rowsText(bounds)}}) : message('Rows')}),
    cmd('cells.delete-columns', {label: bounds ? message(bounds.c1 === bounds.c2 ? 'Column :target' : 'Columns :target', {values: {target: columnsText(bounds)}}) : message('Columns')}),
    cmd('cells.delete-shift-up', {label: message('Cell and shift up')}),
    cmd('cells.delete-shift-left', {label: message('Cell and shift left')}),
  ], icon.delete);
  return [
    ...clipboard(),
    PASTE_SPECIAL_MENU,
    sep,
    ...(snapshot.inTable || snapshot.inPivot ? [] : insert),
    sep,
    ...(snapshot.inTable || snapshot.inPivot ? [] : remove),
    ...tableRows(snapshot),
    CLEAR_MENU,
    ...pivotRows(snapshot),
    sep,
    ...sortFilter(snapshot),
    ...tail(snapshot, bounds),
  ];
}

function lineMenu(snapshot: CellMenuSnapshot, bounds: SelectionBounds | null, rows: boolean): MenuNode[] {
  const target = bounds ? (rows ? rowsText(bounds) : columnsText(bounds)) : '';
  const many = !!bounds && (rows ? bounds.r1 !== bounds.r2 : bounds.c1 !== bounds.c2);
  const sizeLabel = rows
    ? message(many ? 'Change rows :target height' : 'Change row :target height', {values: {target}})
    : message(many ? 'Change columns :target width' : 'Change column :target width', {values: {target}});
  const size = submenu(
    rows ? 'context.row-height' : 'context.column-width',
    sizeLabel,
    rows ? [cmd('cells.autofit-rows'), cmd('cells.row-height')] : [cmd('cells.autofit-columns'), cmd('cells.column-width')],
    rows ? icon.height : icon.width,
  );
  const canHide = !snapshot.hide || !snapshot.hide.allHidden;
  return [
    ...clipboard(),
    PASTE_SPECIAL_MENU,
    sep,
    ...(rows ? [cmd('cells.insert-row-above'), cmd('cells.insert-row-below')] : [cmd('cells.insert-column-left'), cmd('cells.insert-column-right')]),
    sep,
    cmd(rows ? 'cells.delete-rows' : 'cells.delete-columns'),
    CLEAR_MENU,
    ...size,
    ...(canHide ? [cmd(rows ? 'cells.hide-rows' : 'cells.hide-columns')] : []),
    ...showHidden(snapshot.hide, rows),
    sep,
    ...sortFilter(snapshot),
    ...tail(snapshot, bounds),
  ];
}

function allMenu(snapshot: CellMenuSnapshot): MenuNode[] {
  return [
    ...clipboard(),
    PASTE_SPECIAL_MENU,
    sep,
    CLEAR_MENU,
    ...submenu('context.row-height', message('Row height'), [cmd('cells.autofit-rows'), cmd('cells.row-height')], icon.height),
    ...submenu('context.column-width', message('Column width'), [cmd('cells.autofit-columns'), cmd('cells.column-width')], icon.width),
    ...showHidden(snapshot.hide, true),
    ...showHidden(snapshot.hide, false),
    sep,
    ...sortFilter(snapshot),
    sep,
    ...pick(OTHER.conditional),
    sep,
    ...pick(OTHER.numberFormat, {label: message('Number format'), icon: icon.number}),
  ];
}

function viewMenu(snapshot: CellMenuSnapshot, bounds: SelectionBounds | null): MenuNode[] {
  const cells = snapshot.kind === 'cells' || snapshot.kind === 'row' || snapshot.kind === 'column';
  return [
    cmd('cells.copy'),
    ...(cells ? rangeLink(bounds) : []),
    ...(snapshot.kind === 'cells' && !snapshot.comment ? pick(OTHER.comment, {label: message('Comment'), icon: icon.comment}) : []),
  ];
}

function buildMenu(snapshot: CellMenuSnapshot, selectionName: string, drawing: DrawingKind | null): MenuNode[] {
  const bounds = parseSelection(selectionName);
  if (snapshot.view) return tidy(viewMenu(snapshot, bounds));
  switch (snapshot.kind) {
    case 'edit':
      return clipboard();
    case 'text':
    case 'object':
      return tidy([...clipboard(), sep, ...objectSettings(snapshot, drawing)]);
    case 'row':
      return tidy(lineMenu(snapshot, bounds, true));
    case 'column':
      return tidy(lineMenu(snapshot, bounds, false));
    case 'all':
      return tidy(allMenu(snapshot));
    default:
      return tidy(cellsMenu(snapshot, bounds));
  }
}

export function CellContextMenu({menu, onClose}: {menu: OpenMenu; onClose: () => void}) {
  const drawing = drawingKind(useCellDrawing());
  const extensionNodes = useExtensionContextNodes();
  const nodes = useMemo(() => {
    const built = buildMenu(menu.snapshot, menu.selection, drawing);
    return menu.snapshot.kind === 'cells' ? withExtensionNodes(built, extensionNodes) : built;
  }, [menu, drawing, extensionNodes]);
  return <ContextPanel x={menu.snapshot.x} y={menu.snapshot.y} nodes={nodes} onClose={onClose} />;
}
