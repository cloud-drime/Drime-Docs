import {AltTextIcon, CenterOnSlideIcon, TuneIcon} from '@drime-docs/icons';
import {message, type MessageDescriptor} from '../../../i18n';
import type {CommandContext, OfficeCommand} from '../../../commands/command';
import {lazyModule} from '../../../shell/deferred';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {drawingCommands} from '../../../media/drawing-commands';
import {FILL, GRAD, isTextArtShape, LINE_BEGIN, STROKE} from '../../../media/constants';
import {colorFromHex, noFill, obj, ptToMm, shapeProps, solidFill} from '../../../media/wire';
import {useEditing} from '../slide-state';
import {applyToObject, currentSlideObject, SLIDE_DRAWINGS, strokeOf, useSlideObject} from './selection';

const altTextDialog = lazyModule(() => import('./alt-text-dialog').then(module => module.AltTextDialog));

export interface Gradient {
  colors: string[];
  angle: number;
}

function gradientFill({colors, angle}: Gradient) {
  return obj('asc_CShapeFill', {
    Type: FILL.Grad,
    Fill: obj('asc_CFillGrad', {
      GradType: GRAD.Linear,
      LinearAngle: angle * 60000,
      LinearScale: true,
      Positions: colors.map((_, index) => Math.round((index / (colors.length - 1)) * 100000)),
      Colors: colors.map(colorFromHex),
    }),
  });
}

type FillValue = string | null | Gradient;

function fillOf(value: FillValue) {
  if (value === null) return noFill();
  if (typeof value === 'string') return solidFill(value);
  return gradientFill(value);
}

function shapeApply(context: CommandContext, fields: Record<string, unknown>) {
  const object = currentSlideObject(context.engine);
  if (object?.kind === 'shape' && isTextArtShape(object.value) && (fields.Fill || fields.Stroke)) {
    const art = fields.Fill ? {Fill: fields.Fill} : {Line: fields.Stroke};
    return context.call('ShapeApply', shapeProps({TextArtProperties: obj('asc_TextArtProperties', art)}));
  }
  return context.call('ShapeApply', shapeProps(fields));
}

function lineFields(context: CommandContext, change: Record<string, unknown>) {
  const stroke = strokeOf(currentSlideObject(context.engine));
  const visible = !!stroke && stroke.Type !== STROKE.None;
  const base: Record<string, unknown> = visible ? {Type: STROKE.Color} : {Type: STROKE.Color, Width: ptToMm(1), Color: colorFromHex('#000000')};
  return {Stroke: obj('asc_CStroke', {...base, ...change})};
}

const {commands: shared} = drawingCommands({
  ...SLIDE_DRAWINGS,
  current: engine => currentSlideObject(engine)?.drawing ?? null,
  useCanInsert: useEditing,
  insertImages: ({engine}, urls, token) => engine.client.host('insertImageUrls', urls, token),
  replaceImage: ({engine}, url) => engine.client.host('mediaReplaceImageUrl', url),
  startShape: ({engine}, preset) => void engine.client.host('insertShape', preset),
  cancelShape: ({engine}) => void engine.client.host('insertCancel'),
  insertTextArt: ({engine}, preset) => {
    void engine.client.host('objectTextArt', preset);
    engine.focus();
  },
  changeShape: ({call}, preset) => void call('ChangeShapeType', preset),
  arrange: ({engine}, level) => engine.client.host('objectArrange', level),
  align: ({engine}, align) => engine.client.host('objectAlign', align),
  distribute: ({engine}, axis) => engine.client.host('objectDistribute', axis),
  group: ({engine}, grouped) => engine.client.host('objectGroup', grouped),
  rotatable: drawing => !drawing.ChartProperties,
  settingsLabel: message('Format options'),
  upstream: {
    insertImage: 'Toolbar.onInsertImage',
    selectionTools: 'DocumentHolder.onGroupImg',
    rotate: 'DocumentHolder.onImgRotate',
    flip: 'DocumentHolder.onImgFlip',
  },
});

function useObjectEnabled(test?: (kind: string, line: boolean) => boolean) {
  const usable = useSlideObject(object => !!object && !object.locked && (!test || test(object.kind, object.line)));
  const editing = useEditing();
  return usable && editing;
}

const useShapeState = () => ({enabled: useObjectEnabled(kind => kind === 'shape')});
const useOutlineState = () => ({enabled: useObjectEnabled(kind => kind === 'shape' || kind === 'image')});
const useArrowState = () => ({enabled: useObjectEnabled((kind, line) => kind === 'shape' && line)});

function center(id: string, axis: 'horizontal' | 'vertical' | 'both', label: MessageDescriptor): OfficeCommand {
  return {
    id,
    label,
    icon: <CenterOnSlideIcon size="sm" />,
    edits: true,
    upstream: 'DocumentHolder.onShapeAlign',
    useCommandState: () => ({enabled: useObjectEnabled()}),
    run: ({engine}) => engine.client.host('objectCenter', axis),
  };
}

export const OBJECT_COMMANDS: OfficeCommand[] = [
  ...shared,
  {
    id: 'object.fill',
    label: message('Fill color'),
    edits: true,
    upstream: 'ShapeSettings.onColorsBackSelect',
    useCommandState: useShapeState,
    run: (context, value: FillValue) => shapeApply(context, {Fill: fillOf(value ?? null)}),
  },
  {
    id: 'object.line-color',
    label: message('Border color'),
    edits: true,
    upstream: 'ShapeSettings.onColorsBorderSelect',
    useCommandState: useOutlineState,
    run: (context, value: string | null) =>
      shapeApply(context, value === null ? {Stroke: obj('asc_CStroke', {Type: STROKE.None})} : lineFields(context, {Color: colorFromHex(value)})),
  },
  {
    id: 'object.line-weight',
    label: message('Border weight'),
    edits: true,
    upstream: 'ShapeSettings.onBorderSizeSelect',
    useCommandState: useOutlineState,
    run: (context, pt: number) => shapeApply(context, lineFields(context, {Width: ptToMm(Number(pt) || 1)})),
  },
  {
    id: 'object.line-dash',
    label: message('Border dash'),
    edits: true,
    upstream: 'ShapeSettings.onBorderTypeSelect',
    useCommandState: useOutlineState,
    run: (context, dash: number) => shapeApply(context, lineFields(context, {PrstDash: Number(dash)})),
  },
  {
    id: 'object.arrow-start',
    label: message('Line start'),
    edits: true,
    upstream: 'ShapeSettingsAdvanced.onSelectBeginStyle',
    useCommandState: useArrowState,
    run: (context, style: number) => shapeApply(context, lineFields(context, {Linebeginstyle: Number(style ?? LINE_BEGIN.None)})),
  },
  {
    id: 'object.arrow-end',
    label: message('Line end'),
    edits: true,
    upstream: 'ShapeSettingsAdvanced.onSelectEndStyle',
    useCommandState: useArrowState,
    run: (context, style: number) => shapeApply(context, lineFields(context, {Lineendstyle: Number(style ?? LINE_BEGIN.None)})),
  },
  {
    id: 'object.arrow-size',
    label: message('Arrow size'),
    edits: true,
    upstream: 'ShapeSettingsAdvanced.onSelectEndSize',
    useCommandState: useArrowState,
    run: (context, value: {side: 'start' | 'end'; size: number}) =>
      shapeApply(context, lineFields(context, value.side === 'start' ? {Linebeginsize: value.size} : {Lineendsize: value.size})),
  },
  {
    id: 'object.text-align-vertical',
    label: message('Vertical alignment'),
    edits: true,
    upstream: 'DocumentHolder.onParagraphVAlign',
    useCommandState: () => ({enabled: useObjectEnabled(kind => kind === 'shape')}),
    run: (context, value: number) => shapeApply(context, {VerticalTextAlign: Number(value)}),
  },
  {
    id: 'object.text-direction',
    label: message('Text direction'),
    edits: true,
    upstream: 'DocumentHolder.onParagraphDirection',
    useCommandState: () => ({enabled: useObjectEnabled(kind => kind === 'shape')}),
    run: (context, value: number) => shapeApply(context, {Vert: Number(value)}),
  },
  center('object.center-horizontal', 'horizontal', message('Horizontally')),
  center('object.center-vertical', 'vertical', message('Vertically')),
  center('object.center-both', 'both', message('Center on slide')),
  {
    id: 'object.alt-text',
    label: message('Alt text'),
    icon: <AltTextIcon size="sm" />,
    shortcut: {key: 'Y', mod: true, alt: true},
    edits: true,
    upstream: 'DocumentHolder.onAltText',
    useCommandState: () => ({enabled: useObjectEnabled(kind => kind === 'shape' || kind === 'image' || kind === 'chart')}),
    run: async ({engine}) => {
      const object = currentSlideObject(engine);
      if (!object) return;
      const result = await openEngineDialog<{title: string; description: string}, {title: string; description: string}>(engine, await altTextDialog(), {
        title: object.value.Title ?? '',
        description: object.value.Description ?? '',
      });
      engine.focus();
      if (result) await applyToObject(engine, {Title: result.title, Description: result.description});
    },
  },
  {
    id: 'object.format-options',
    label: message('Format options'),
    icon: <TuneIcon size="sm" />,
    edits: true,
    upstream: 'RightMenu.onRightMenuOpen',
    useCommandState: () => ({enabled: useObjectEnabled()}),
    run: ({open}) => open('panel:format-options'),
  },
];

export function preloadObjectDialogs() {
  altTextDialog.preload();
}
