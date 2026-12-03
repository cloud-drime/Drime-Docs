import {createElement} from 'react';
import {ToolButton, ToolGroup} from '../shell/toolbar/toolbar-kit';
import {ResponsiveToolbar, type ToolbarGroup} from '../shell/toolbar/responsive-toolbar';
import {SLIDES_DOMAINS} from './domains';
import {type FocusObject, useFocusObjects} from './domains/slide-state';
import {LINE_PRESETS} from './domains/objects/selection';

interface GroupLayout {
  id: string;
  priority: number;
  slots: string[];
  className?: string;
}

const START: GroupLayout[] = [
  {id: 'slide', priority: 100, slots: ['slides.new']},
  {id: 'history', priority: 98, slots: ['home.undo', 'home.redo', 'file.print', 'home.paint-format']},
  {id: 'zoom', priority: 60, slots: ['view.zoom']},
  {id: 'insert', priority: 95, slots: ['insert.select', 'insert.text-box', 'insert.shape', 'insert.line']},
  {id: 'media', priority: 80, slots: ['insert.image', 'review.add-comment']},
];

const SLIDE_TOOLS: GroupLayout[] = [{id: 'slide-panels', priority: 70, slots: ['slides.background', 'slides.layout-panel', 'slides.theme', 'slides.transition'], className: '!gap-0'}];

const ARRANGE: GroupLayout = {id: 'arrange', priority: 74, slots: ['object.arrange']};
const OBJECT_PANELS: GroupLayout = {id: 'object-panels', priority: 72, slots: ['object.format-options', 'object.animate'], className: '!gap-0'};

const OBJECT_TOOLS: GroupLayout[] = [
  {id: 'object', priority: 91, slots: ['object.fill', 'object.line-color', 'object.line-weight', 'object.line-dash', 'object.arrow-start', 'object.arrow-end']},
  ARRANGE,
  {id: 'font', priority: 90, slots: ['home.font'], className: '[&_button]:w-[112px]'},
  {id: 'size', priority: 88, slots: ['home.font-size'], className: '[&_input]:w-[32px]'},
  {id: 'text', priority: 92, slots: ['home.bold', 'home.italic', 'home.underline', 'home.strikethrough', 'home.text-color', 'home.highlight']},
  {id: 'link', priority: 50, slots: ['insert.link']},
  {id: 'paragraph', priority: 85, slots: ['home.align', 'home.line-spacing', 'home.bullets', 'home.numbering']},
  {id: 'paragraph-more', priority: 55, slots: ['home.indent-decrease', 'home.indent-increase', 'home.clear-formatting']},
  OBJECT_PANELS,
];

const LINE_TOOLS: GroupLayout[] = [
  {id: 'object', priority: 75, slots: ['object.line-color', 'object.line-weight', 'object.line-dash', 'object.arrow-start', 'object.arrow-end']},
  ARRANGE,
  {id: 'link', priority: 50, slots: ['insert.link']},
  OBJECT_PANELS,
];

const PICTURE_TOOLS: GroupLayout[] = [
  {id: 'picture', priority: 78, slots: ['object.crop', 'object.replace-image']},
  {id: 'object', priority: 75, slots: ['object.line-color', 'object.line-weight', 'object.line-dash']},
  ARRANGE,
  {id: 'link', priority: 50, slots: ['insert.link']},
  OBJECT_PANELS,
];

const CHART_TOOLS: GroupLayout[] = [{id: 'chart', priority: 91, slots: ['charts.edit-data', 'charts.settings']}, ARRANGE, OBJECT_PANELS];

const TOOLS = Object.assign({}, ...SLIDES_DOMAINS.map(domain => domain.tools ?? {}));
const COMMAND_IDS = new Set(SLIDES_DOMAINS.flatMap(domain => domain.commands.map(command => command.id)));

function slot(id: string) {
  return TOOLS[id] ? createElement(TOOLS[id], {key: id}) : COMMAND_IDS.has(id) ? createElement(ToolButton, {key: id, id}) : null;
}

function groupsOf(layout: GroupLayout[]): ToolbarGroup[] {
  return layout.flatMap(group => {
    const nodes = group.slots.map(slot).filter(Boolean);
    return nodes.length ? [{id: group.id, priority: group.priority, node: createElement(ToolGroup, {className: group.className, children: nodes})}] : [];
  });
}

const SLIDE_GROUPS = groupsOf([...START, ...SLIDE_TOOLS]);
const OBJECT_GROUPS = groupsOf([...START, ...OBJECT_TOOLS]);
const LINE_GROUPS = groupsOf([...START, ...LINE_TOOLS]);
const PICTURE_GROUPS = groupsOf([...START, ...PICTURE_TOOLS]);
const CHART_GROUPS = groupsOf([...START, ...CHART_TOOLS]);
const READING_GROUPS = groupsOf([{id: 'reading', priority: 100, slots: ['file.print']}, {id: 'zoom', priority: 60, slots: ['view.zoom']}]);

type Variant = 'slide' | 'object' | 'line' | 'picture' | 'chart';

const VARIANTS: Record<Variant, ToolbarGroup[]> = {slide: SLIDE_GROUPS, object: OBJECT_GROUPS, line: LINE_GROUPS, picture: PICTURE_GROUPS, chart: CHART_GROUPS};

function variantOf(list: FocusObject[]): Variant {
  if (!list.some(object => object.kind !== 'slide' && object.kind !== 'other')) return 'slide';
  const drawings = list.filter(object => object.kind === 'image' || object.kind === 'chart' || object.kind === 'table' || (object.kind === 'shape' && !object.value.FromImage && !object.value.FromChart));
  if (drawings.length && drawings.every(object => object.kind === 'image')) return 'picture';
  if (drawings.length === 1 && drawings[0].kind === 'chart') return 'chart';
  if (drawings.length && drawings.every(object => object.kind === 'shape' && LINE_PRESETS.test(String(object.value.Type ?? '')))) return 'line';
  return 'object';
}

export function SlidesToolbar({reading}: {reading: boolean}) {
  const variant = useFocusObjects(variantOf, 'slide');
  return <ResponsiveToolbar groups={reading ? READING_GROUPS : VARIANTS[variant]} density="compact" mode={reading ? 'view' : 'edit'} />;
}
