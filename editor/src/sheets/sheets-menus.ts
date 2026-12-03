import {message, type MessageDescriptor} from '../i18n';
import type {MenuNode} from '../commands/command';
import {arrange, tidy} from '../commands/menu-layout';
import type {OfficeMenu} from '../shell/menus/office-menubar';
import {SHEETS_DOMAINS} from './domains';
import type {SheetsMenuId} from './domains/domain';

const MENUS: {id: Exclude<SheetsMenuId, 'tab'>; label: MessageDescriptor}[] = [
  {id: 'file', label: message('File')},
  {id: 'edit', label: message('Edit')},
  {id: 'insert', label: message('Insert')},
  {id: 'format', label: message('Format')},
  {id: 'data', label: message('Data')},
  {id: 'view', label: message('View')},
  {id: 'help', label: message('Help')},
];

const LAYOUT: Partial<Record<SheetsMenuId, string[]>> = {
  file: ['file.new', 'file.open', 'file.copy', '|', 'file.share', 'file.download', '|', 'file.rename', 'file.move', '|', 'file.history', 'file.save', '|', 'file.info', 'file.settings', '|', 'file.print'],
  edit: [
    'home.undo',
    'home.redo',
    '|',
    'cells.cut',
    'cells.copy',
    'cells.paste',
    'cells.paste-special-menu',
    '|',
    'cells.select-all',
    'cells.clear',
    '|',
    'cells.delete-rows',
    'cells.delete-columns',
    'cells.delete-cells',
    '|',
    'file.find',
  ],
  insert: [
    'insert.cells',
    'insert.rows',
    'insert.columns',
    'tabs.add-sheet',
    '|',
    'insert.chart',
    'insert.sparkline',
    'data.pivot-create',
    'insert.image',
    'insert.drawing',
    '|',
    'insert.function',
    'insert.link',
    '|',
    'data.dropdown',
    'insert.symbol',
    '|',
    'review.add-comment',
  ],
  data: ['data.sort-sheet', 'data.sort-range', '|', 'data.filter-toggle', 'data.filter-more', 'data.slicer', 'data.slicer-settings', '|', 'data.protect', 'formula.named-ranges', '|', 'data.stats', 'data.validation', 'data.cleanup', 'data.text-to-columns', '|', 'data.outline', 'data.pivot', 'data.table', 'data.what-if', 'data.fill', '|', 'data.import', 'data.external-links', '|', 'data.recalculate', 'formula.auditing'],
  format: [
    'format.number',
    'format.text',
    'format.alignment',
    'format.wrapping',
    'format.rotation',
    '|',
    'format.font-size',
    'format.merge',
    '|',
    'format.conditional',
    'format.alternating',
    'format.cell-styles',
    '|',
    'format.clear',
  ],
  view: ['view.mode', '|', 'view.show', 'view.freeze', 'view.group', '|', 'view.comments', 'view.hidden-sheets', 'view.hide', '|', 'view.zoom', 'view.full-screen'],
  help: ['file.help', 'file.shortcuts', '|', 'file.about'],
};

function sheetsMenuItems(id: SheetsMenuId): MenuNode[] {
  return tidy(arrange(LAYOUT[id], tidy(SHEETS_DOMAINS.flatMap(domain => domain.menus?.[id] ?? []))));
}

export const SHEETS_MENUS: OfficeMenu[] = MENUS.map(menu => ({...menu, items: sheetsMenuItems(menu.id)})).filter(menu => menu.items.length > 0);

export const SHEETS_TAB_MENU: MenuNode[] = sheetsMenuItems('tab');

const READING_MENUS: SheetsMenuId[] = ['file', 'edit', 'view', 'help'];
const HIDDEN_WHILE_READING = ['file.save', 'view.gridlines', 'view.headings', 'view.zeros', 'formula.show-formulas', 'view.freeze', 'view.group', 'view.hidden-sheets', 'view.hide'];
const EDITING = new Set(SHEETS_DOMAINS.flatMap(domain => domain.commands).filter(command => command.edits).map(command => command.id));

function forReading(nodes: MenuNode[], hidden: Set<string>): MenuNode[] {
  return tidy(
    nodes.flatMap((node): MenuNode[] => {
      if (node.type === 'separator') return [node];
      if (hidden.has(node.id)) return [];
      if (node.type === 'command') return EDITING.has(node.id) ? [] : [node];
      if (node.type === 'custom') return [node];
      if (node.edits) return [];
      const items = forReading(node.items, hidden);
      return items.length ? [{...node, items}] : [];
    }),
  );
}

function readingMenus(hidden: string[]): OfficeMenu[] {
  return SHEETS_MENUS.filter(menu => READING_MENUS.includes(menu.id as SheetsMenuId)).map(menu => ({...menu, items: forReading(menu.items, new Set(hidden))}));
}

export const SHEETS_VIEW_MENUS = readingMenus(HIDDEN_WHILE_READING);
export const SHEETS_READER_MENUS = readingMenus([...HIDDEN_WHILE_READING, 'view.mode']);
