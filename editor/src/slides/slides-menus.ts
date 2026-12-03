import {message, type MessageDescriptor} from '../i18n';
import {type MenuNode, sep} from '../commands/command';
import {arrange, tidy} from '../commands/menu-layout';
import type {OfficeMenu} from '../shell/menus/office-menubar';
import {SLIDES_DOMAINS} from './domains';
import type {SlidesMenuId} from './domains/domain';
import {FILMSTRIP_MENU} from './domains/slides';

const MENUS: {id: SlidesMenuId; label: MessageDescriptor}[] = [
  {id: 'file', label: message('File')},
  {id: 'edit', label: message('Edit')},
  {id: 'view', label: message('View')},
  {id: 'insert', label: message('Insert')},
  {id: 'format', label: message('Format')},
  {id: 'slide', label: message('Slides')},
  {id: 'arrange', label: message('Arrange')},
  {id: 'tools', label: message('Tools')},
  {id: 'help', label: message('Help')},
];

const LAYOUT: Partial<Record<SlidesMenuId, string[]>> = {
  file: ['file.new', 'file.open', 'file.copy', '|', 'file.share', 'file.download', '|', 'file.rename', 'file.move', '|', 'file.history', 'file.save', '|', 'file.print'],
  edit: ['home.undo', 'home.redo', '|', 'home.cut', 'home.copy', 'home.paste', '|', 'home.select-all', 'home.delete', 'slides.duplicate'],
  view: ['present.from-current', 'present.presenter', 'motion.panel', '|', 'view.grid', '|', 'view.rulers', 'view.smart-guides', '|', 'view.notes', 'view.filmstrip', '|', 'view.zoom', 'view.full-screen'],
  insert: [
    'insert.image',
    'insert.video',
    'insert.text-box',
    'insert.shape-menu',
    'insert.table-menu',
    'insert.chart-menu',
    'insert.line',
    'insert.text-art',
    '|',
    'insert.symbol',
    'motion.add',
    '|',
    'insert.link',
    'review.add-comment',
    '|',
    'slides.new',
    'insert.slide-numbers',
  ],
  format: ['format.text', 'format.align', 'format.line-spacing', 'format.lists', '|', 'object.text-box-menu', 'object.image', 'object.borders', '|', 'object.format-options', 'home.clear-formatting'],
  arrange: ['object.order', 'object.align', 'object.distribute', 'object.center', 'object.rotate', '|', 'media.group', 'media.ungroup', 'object.merge'],
  slide: ['slides.new', 'slides.duplicate', 'slides.delete', 'slides.hide', 'slides.move', '|', 'slides.background', 'slides.apply-layout-menu', 'slides.transition', '|', 'slides.theme'],
  help: ['file.help', '|', 'file.about'],
};

const COMMAND_IDS = new Set(SLIDES_DOMAINS.flatMap(domain => domain.commands.map(command => command.id)));

function known(nodes: MenuNode[]): MenuNode[] {
  return nodes.flatMap((node): MenuNode[] => {
    if (node.type === 'command') return COMMAND_IDS.has(node.id) ? [node] : [];
    if (node.type !== 'submenu') return [node];
    const items = known(node.items);
    return items.some(item => item.type !== 'separator') ? [{...node, items: tidy(items)}] : [];
  });
}

function menuItems(id: SlidesMenuId): MenuNode[] {
  return tidy(arrange(LAYOUT[id], known(SLIDES_DOMAINS.flatMap(domain => domain.menus?.[id] ?? []))));
}

export const SLIDES_MENUS: OfficeMenu[] = MENUS.map(menu => ({...menu, items: menuItems(menu.id)})).filter(menu => menu.items.length > 0);

export const SLIDES_THUMBNAIL_MENU: MenuNode[] = menuItems('thumbnail');

export const SLIDES_FILMSTRIP_MENU: MenuNode[] = tidy(known(FILMSTRIP_MENU));

export const SLIDES_CANVAS_MENU: MenuNode[] = tidy([...menuItems('canvas'), sep, ...menuItems('thumbnail').filter(node => node.type === 'submenu')]);

export const SLIDES_OBJECT_MENU: MenuNode[] = menuItems('object');

const EDITING = new Set(SLIDES_DOMAINS.flatMap(domain => domain.commands).filter(command => command.edits).map(command => command.id));
const READING: SlidesMenuId[] = ['file', 'edit', 'view', 'help'];
const HIDDEN_WHILE_READING = new Set(['file.save', 'view.rulers', 'view.smart-guides']);

function forReading(nodes: MenuNode[]): MenuNode[] {
  return tidy(
    nodes.flatMap((node): MenuNode[] => {
      if (node.type === 'separator' || node.type === 'custom') return [node];
      if (HIDDEN_WHILE_READING.has(node.id)) return [];
      if (node.type === 'command') return EDITING.has(node.id) ? [] : [node];
      if (node.edits) return [];
      const items = forReading(node.items);
      return items.length ? [{...node, items}] : [];
    }),
  );
}

export const SLIDES_READER_MENUS: OfficeMenu[] = SLIDES_MENUS.filter(menu => READING.includes(menu.id as SlidesMenuId)).map(menu => ({...menu, items: forReading(menu.items)}));
