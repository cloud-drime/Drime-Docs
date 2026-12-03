import type {EngineHandle} from '../../../engine/engine-context';
import {COLOR, FILL, isTextArtShape, SELECT_ELEMENT, STROKE} from '../../../media/constants';

const SOLID_DASH = 6;
const PT_PER_MM = 72 / 25.4;

export type ObjectKind = 'image' | 'shape' | 'chart' | 'textart' | 'table';

export interface ObjectSelection {
  kind: ObjectKind;
  locked: boolean;
  canFill: boolean;
  fill: string | null | undefined;
  line: {color: string | null; pt: number; dash: number; transparent: number | null};
  wrap: number | null;
  canWrap: boolean;
  cellFill: string | null;
}

type Wire = Record<string, any>;

const hex = (color: Wire | null | undefined): string | null => {
  if (!color || color.R === undefined || color.Auto) return null;
  const channel = (value: unknown) => Number(value ?? 0).toString(16).padStart(2, '0');
  return `#${channel(color.R)}${channel(color.G)}${channel(color.B)}`;
};

function describe(elements: unknown): ObjectSelection | null {
  if (!Array.isArray(elements)) return null;
  const list = elements as {ObjectType?: number; ObjectValue?: Wire}[];
  const drawing = [...list].reverse().find(element => element?.ObjectType === SELECT_ELEMENT.Image)?.ObjectValue;
  const table = list.find(element => element?.ObjectType === SELECT_ELEMENT.Table)?.ObjectValue;
  if (!drawing && !table) return null;

  const shape: Wire | undefined = drawing?.ShapeProperties ?? undefined;
  const kind: ObjectKind = !drawing ? 'table' : drawing.ChartProperties ? 'chart' : shape ? (isTextArtShape(shape) ? 'textart' : 'shape') : 'image';
  const fill: Wire | undefined = shape?.Fill ?? undefined;
  const stroke: Wire | undefined = shape?.Stroke ?? undefined;
  const lineless = !stroke || stroke.Type === STROKE.None;
  return {
    kind,
    locked: !!(drawing ?? table)?.Locked,
    canFill: shape?.CanFill !== false,
    fill: !fill || fill.Type === FILL.NoFill ? null : fill.Type === FILL.Solid ? hex(fill.Fill?.Color) : undefined,
    line: {
      color: lineless ? null : hex(stroke?.Color),
      pt: lineless ? 0 : Math.round((stroke?.Width ?? 0) * PT_PER_MM * 100) / 100,
      dash: stroke?.PrstDash ?? SOLID_DASH,
      transparent: stroke?.Transparent ?? null,
    },
    wrap: drawing?.WrappingStyle ?? null,
    canWrap: !!drawing?.CanBeFlow && !drawing?.FromGroup,
    cellFill: table?.CellsBackground?.Value === 0 ? hex(table.CellsBackground.Color) : null,
  };
}

export function selectionOf(args: unknown[]): ObjectSelection | null {
  return describe(args[0]);
}

export function currentSelection(engine: EngineHandle): ObjectSelection | null {
  return describe(engine.store.get('asc_onFocusObject')?.[0]);
}

const obj = (name: string, fields: Wire = {}) => ({__c: `Asc.${name}`, __new: true, ...fields});

function color(value: string) {
  const n = parseInt(value.replace('#', ''), 16);
  return obj('asc_CColor', {Type: COLOR.Srgb, R: n >> 16, G: (n >> 8) & 0xff, B: n & 0xff, A: 255});
}

export function shapeFill(value: string | null) {
  return value === null ? obj('asc_CShapeFill', {Type: FILL.NoFill}) : obj('asc_CShapeFill', {Type: FILL.Solid, Fill: obj('asc_CFillSolid', {Color: color(value)})});
}

export function shapeLine({color: value, pt, dash, transparent}: {color: string; pt: number; dash: number; transparent?: number | null}) {
  if (pt < 0.00001) return obj('asc_CStroke', {Type: STROKE.None});
  return obj('asc_CStroke', {
    Type: STROKE.Color,
    Color: color(value),
    Width: pt / PT_PER_MM,
    PrstDash: dash,
    ...(transparent === null || transparent === undefined ? {} : {Transparent: transparent}),
  });
}

export function applyShape(engine: EngineHandle, fields: Wire) {
  return engine.client.call('ImgApply', obj('asc_CImgProperty', {ShapeProperties: obj('asc_CShapeProperty', fields)}));
}
