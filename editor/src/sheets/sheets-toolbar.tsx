import {type ComponentType, createElement, type ReactNode} from 'react';
import {ToolButton, ToolGroup} from '../shell/toolbar/toolbar-kit';
import {ResponsiveToolbar, type ToolbarGroup} from '../shell/toolbar/responsive-toolbar';
import {ToolSlide} from '../shell/toolbar/tool-slide';
import {useEditorMode} from '../commands/command-context';
import {SHEETS_DOMAINS} from './domains';

type Slot = string | {id: string; only: 'edit' | 'view'};

interface GroupLayout {
  id: string;
  priority: number;
  slots: Slot[];
  reading?: boolean;
  className?: string;
}

const LAYOUT: GroupLayout[] = [
  {id: 'history', priority: 100, slots: ['home.undo', 'home.redo']},
  {id: 'zoom', priority: 30, slots: ['view.zoom'], reading: true},
  {id: 'actions', priority: 40, slots: ['file.print', {id: 'home.paint-format', only: 'edit'}, {id: 'file.download', only: 'view'}], reading: true},
  {id: 'number-format', priority: 70, slots: ['format.number-format'], className: '[&_button]:w-[88px]'},
  {id: 'number', priority: 55, slots: ['format.currency', 'format.percent', 'format.decimal-decrease', 'format.decimal-increase']},
  {id: 'font', priority: 90, slots: ['home.font'], className: '[&_button]:w-[100px]'},
  {id: 'size', priority: 85, slots: ['home.font-size'], className: '[&_input]:w-[32px]'},
  {id: 'text', priority: 95, slots: ['home.bold', 'home.italic', 'home.underline', 'home.strikethrough', 'home.text-color']},
  {id: 'cells', priority: 80, slots: ['home.fill-color', 'format.merge', 'format.borders']},
  {id: 'alignment', priority: 75, slots: ['format.align', 'format.valign', 'format.wrap']},
  {id: 'filter', priority: 50, slots: ['data.filter']},
  {id: 'insert', priority: 65, slots: ['insert.link', 'insert.sum', 'review.add-comment', 'insert.chart']},
];

const TOOLS: Record<string, ComponentType> = Object.assign({}, ...SHEETS_DOMAINS.map(domain => domain.tools ?? {}));
const COMMAND_IDS = new Set(SHEETS_DOMAINS.flatMap(domain => domain.commands.map(command => command.id)));

function ModeSlot({only, children}: {only: 'edit' | 'view'; children: ReactNode}) {
  const viewing = useEditorMode() === 'view';
  return <ToolSlide show={viewing === (only === 'view')}>{children}</ToolSlide>;
}

function slot(entry: Slot) {
  const id = typeof entry === 'string' ? entry : entry.id;
  const key = typeof entry === 'string' ? id : undefined;
  const node = TOOLS[id] ? createElement(TOOLS[id], {key}) : COMMAND_IDS.has(id) ? createElement(ToolButton, {key, id}) : null;
  if (!node || typeof entry === 'string') return node;
  return <ModeSlot key={id} only={entry.only}>{node}</ModeSlot>;
}

const GROUPS: ToolbarGroup[] = LAYOUT.flatMap(group => {
  const nodes = group.slots.map(slot).filter(Boolean);
  return nodes.length ? [{id: group.id, priority: group.priority, node: createElement(ToolGroup, {className: group.className, children: nodes})}] : [];
});

const READING_IDS = new Set(LAYOUT.filter(group => group.reading).map(group => group.id));
const READING_GROUPS: ToolbarGroup[] = GROUPS.filter(group => READING_IDS.has(group.id));

export function SheetsToolbar({reading}: {reading: boolean}) {
  return <ResponsiveToolbar groups={reading ? READING_GROUPS : GROUPS} density="compact" mode={reading ? 'view' : 'edit'} />;
}
