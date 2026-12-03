import {ComponentType, createElement, ReactNode} from 'react';
import {message, MessageDescriptor} from '../i18n';
import {
  DocumentAddIcon,
  HeaderFooterIcon,
  type IconProps,
  MoreCircleIcon,
  PageSetupIcon,
  PenToolIcon,
  ReviewIcon,
  SpecialCharactersIcon,
} from '@drime-docs/icons';
import {cmd, MenuNode} from '../commands/command';
import {useEditorMode} from '../commands/command-context';
import {nodeId, tidy} from '../commands/menu-layout';
import type {OfficeMenu} from '../shell/menus/office-menubar';
import {TEXT_COMMANDS} from './commands/text-commands';
import {DOCS_DOMAINS} from './domains';
import {withMenuSearch} from './menu-search';
import type {DocsMenuId} from './domains/domain';

type TopMenuId = Exclude<DocsMenuId, 'review'>;

const MENUS: {id: TopMenuId; label: MessageDescriptor; sources: DocsMenuId[]}[] = [
  {id: 'file', label: message('File'), sources: ['file']},
  {id: 'edit', label: message('Edit'), sources: ['edit']},
  {id: 'view', label: message('View'), sources: ['view']},
  {id: 'insert', label: message('Insert'), sources: ['insert']},
  {id: 'format', label: message('Format'), sources: ['format']},
  {id: 'tools', label: message('Tools'), sources: ['tools', 'review']},
  {id: 'extensions', label: message('Add-ons'), sources: ['extensions']},
  {id: 'help', label: message('Help'), sources: ['help']},
];

type Slot = string | MenuNode | Group | Relabel | FirstOf;

interface Group {
  group: string;
  label: MessageDescriptor;
  icon: ReactNode;
  items: Slot[];
  reads?: boolean;
}

interface Relabel {
  relabel: string;
  label: MessageDescriptor;
}

interface FirstOf {
  first: string[];
}

const icon = (Icon: ComponentType<IconProps>) => createElement(Icon, {size: 'sm'});
const group = (id: string, label: MessageDescriptor, Icon: ComponentType<IconProps>, items: Slot[], reads?: boolean): Group => ({
  group: id,
  label,
  icon: icon(Icon),
  items,
  reads,
});
const relabel = (id: string, label: MessageDescriptor): Relabel => ({relabel: id, label});
const firstOf = (...ids: string[]): FirstOf => ({first: ids});

const LAYOUT: Record<TopMenuId, Slot[]> = {
  file: [
    group('file.new-menu', message('New'), DocumentAddIcon, ['file.new', 'file.new-from-template'], true),
    'file.open',
    'file.save-copy-as',
    '|',
    'file.download-as',
    '|',
    'file.rename',
    '|',
    'file.history',
    'file.save',
    '|',
    'file.info',
    'view.language',
    group('file.page-setup', message('Page setup'), PageSetupIcon, [
      'pageless.toggle',
      '|',
      'layout.orientation',
      'layout.size',
      'layout.margins',
      '|',
      'layout.page-background',
      'layout.hyphenation',
    ]),
    'file.protect',
    'file.print',
  ],
  edit: [
    'undo',
    'redo',
    '|',
    'home.cut',
    'home.copy',
    'home.paste',
    cmd('context.paste-plain'),
    'home.paste-special',
    '|',
    'home.select-all',
    '|',
    'view.find',
    'view.replace',
  ],
  view: [
    'view.mode',
    relabel('review.comments-menu', message('Comments')),
    '|',
    'pageless.text-width',
    'view.rulers',
    firstOf('doc-tabs.panel', 'navigation.toggle'),
    'view.thumbnails',
    'view.para-marks',
    'view.table-gridlines',
    '|',
    'view.full-screen',
    'view.zoom',
    'view.interface-theme',
  ],
  insert: [
    relabel('media.insert-image', message('Image')),
    'tables.menu-insert-table',
    'references.hyperlink',
    group('insert.drawing', message('Drawing'), PenToolIcon, ['media.shapes', 'media.text-box', 'media.text-art', 'media.smart-art']),
    'media.charts',
    group('insert.symbols', message('Symbols'), SpecialCharactersIcon, [
      'emoji.insert',
      cmd('media.insert-symbol', {label: message('Special characters')}),
      'media.equation',
    ]),
    '|',
    'doc-tabs.insert',
    'home.horizontal-line',
    'layout.breaks',
    group('insert.page-elements', message('Page elements'), HeaderFooterIcon, [
      'layout.headers-footers',
      'layout.page-numbers',
      'references.menu-notes',
      'layout.watermarks',
      '|',
      'references.caption',
      'references.crossref',
      'references.tof',
      'references.tof-update',
    ]),
    'references.menu-toc',
    'references.bookmarks',
    group('insert.more', message('More'), MoreCircleIcon, [
      'media.insert-video',
      'media.insert-spreadsheet',
      'layout.empty-page',
      '|',
      'references.datetime',
      'layout.insert-field',
      'references.menu-controls',
      '|',
      'home-format-dropcap',
      'references.menu-toc-level',
    ]),
    '|',
    cmd('review.add-comment', {label: message('Comment')}),
  ],
  format: [
    'home-format-text',
    'home-format-style',
    'home-format-align',
    'home-format-spacing',
    'layout.columns',
    'home-format-lists',
    '|',
    'layout.orientation',
    'pageless.toggle',
    '|',
    'tables.menu-format',
    'media.image-formatting',
    '|',
    'auto-format.rules',
    'home.paint-format',
    'clear-formatting',
  ],
  tools: [
    'view.spelling',
    'view.word-count',
    relabel('review.changes-menu', message('Review suggested edits')),
    relabel('review.compare-menu', message('Compare documents')),
    group('tools.track-changes', message('Track changes'), ReviewIcon, [
      'review.track-me-row',
      'review.track-everyone-row',
      '|',
      'review.show-heading',
      'review.display-markup',
      'review.display-simple',
      'review.display-final',
      'review.display-original',
    ]),
    'layout.line-numbers',
    '|',
    'references.menu-forms',
    'review.chat-panel',
    '|',
    'file.autocorrect',
    'file.settings',
  ],
  extensions: ['extensions.macros', 'extensions.run-macro'],
  help: ['file.help', 'file.shortcuts', '|', 'file.about'],
};

const NOT_SHOWN = ['review.comments-panel', 'review.add-comment', 'file.protect-document'];

const commands = () => [...TEXT_COMMANDS, ...DOCS_DOMAINS.flatMap(domain => domain.commands)];

let labels: Map<string, MessageDescriptor> | null = null;

function labelOf(id: string) {
  if (!labels) labels = new Map(commands().map(command => [command.id, command.label]));
  return labels.get(id);
}

const isRegistered = (id: string) => !!labelOf(id);

const ownNodes = (sources: DocsMenuId[]) => tidy(sources.flatMap(source => DOCS_DOMAINS.flatMap(domain => domain.menus?.[source] ?? [])));

let catalog: Map<string, MenuNode> | null = null;

function find(id: string): MenuNode | null {
  if (!catalog) {
    catalog = new Map();
    for (const node of MENUS.flatMap(menu => ownNodes(menu.sources))) {
      const key = nodeId(node);
      if (key && !catalog.has(key)) catalog.set(key, node);
    }
  }
  return catalog.get(id) ?? (isRegistered(id) ? cmd(id) : null);
}

function slotIds(slots: Slot[]): string[] {
  return slots.flatMap(slot => {
    if (typeof slot === 'string') return slot === '|' ? [] : [slot];
    if ('group' in slot) return slotIds(slot.items);
    if ('relabel' in slot) return [slot.relabel];
    if ('first' in slot) return slot.first;
    return slot.type === 'separator' ? [] : [slot.id];
  });
}

const PLACED = new Set([...Object.values(LAYOUT).flatMap(slotIds), ...NOT_SHOWN]);

const useCanEdit = () => useEditorMode() !== 'view';

function place(slots: Slot[]): MenuNode[] {
  return slots.flatMap((slot): MenuNode[] => {
    if (typeof slot === 'string') {
      if (slot === '|') return [{type: 'separator'}];
      const node = find(slot);
      return node ? [node] : [];
    }
    if ('group' in slot) {
      const items = tidy(place(slot.items));
      if (!items.length) return [];
      return [{type: 'submenu', id: slot.group, label: slot.label, icon: slot.icon, items, ...(slot.reads ? {} : {edits: true, useEnabled: useCanEdit})}];
    }
    if ('relabel' in slot) {
      const node = find(slot.relabel);
      return node && node.type !== 'separator' && node.type !== 'custom' ? [{...node, label: slot.label}] : node ? [node] : [];
    }
    if ('first' in slot) {
      const node = slot.first.map(find).find(Boolean);
      return node ? [node] : [];
    }
    return slot.type !== 'command' || isRegistered(slot.id) ? [slot] : [];
  });
}

function sections(menu: (typeof MENUS)[number]): MenuNode[] {
  const rest = ownNodes(menu.sources).filter(node => {
    const key = nodeId(node);
    return !!key && !PLACED.has(key);
  });
  return tidy([...place(LAYOUT[menu.id]), {type: 'separator'}, ...rest]);
}

const withItems = (menus: OfficeMenu[]) => menus.filter(menu => menu.items.length > 0);

export const DOCS_MENUS: OfficeMenu[] = withMenuSearch(withItems(MENUS.map(menu => ({id: menu.id, label: menu.label, items: sections(menu)}))), labelOf);

const READING_MENUS: TopMenuId[] = ['file', 'edit', 'view', 'tools', 'extensions', 'help'];
const HIDDEN_WHILE_READING = [
  'file.protect',
  'home.paste-special',
  'view.replace',
  'view.para-marks',
  'view.table-gridlines',
  'references.menu-forms',
  'file.autocorrect',
  'review.add-comment',
  'review.add-comment-document',
  'review.resolve-menu',
  'review.remove-menu',
  'review.changes-menu',
  'review.compare-menu',
];

const editingCommands = new Set(commands().filter(command => command.edits).map(command => command.id));

function forReading(nodes: MenuNode[], hidden: Set<string>): MenuNode[] {
  return tidy(
    nodes.flatMap((node): MenuNode[] => {
      if (node.type === 'separator') return [node];
      if (hidden.has(node.id)) return [];
      if (node.type === 'command') return editingCommands.has(node.id) ? [] : [node];
      if (node.type === 'custom') return [node];
      if (node.edits) return [];
      const items = forReading(node.items, hidden);
      return items.length ? [{...node, items}] : [];
    }),
  );
}

function readingMenus(hidden: string[]): OfficeMenu[] {
  return withMenuSearch(
    withItems(MENUS.filter(menu => READING_MENUS.includes(menu.id)).map(menu => ({id: menu.id, label: menu.label, items: forReading(sections(menu), new Set(hidden))}))),
    labelOf,
  );
}

export const DOCS_VIEW_MENUS = readingMenus(HIDDEN_WHILE_READING);
export const DOCS_READER_MENUS = readingMenus([...HIDDEN_WHILE_READING, 'view.mode']);
