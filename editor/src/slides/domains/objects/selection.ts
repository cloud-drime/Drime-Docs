import type {EngineHandle} from '../../../engine/engine-context';
import {useEngineValue} from '../../../engine/engine-context';
import type {DrawingAdapter} from '../../../media/drawing-adapter';
import type {WireDrawing, WireShape, WireStroke} from '../../../media/drawing';
import {FILL, isTextArtShape, STROKE} from '../../../media/constants';
import {hexFromWire, imgProps, shapeProps} from '../../../media/wire';
import {type EngineObject, focusObjects, type FocusObject} from '../slide-state';

export type ObjectKind = 'shape' | 'image' | 'chart' | 'table';

export interface SlideObject {
  kind: ObjectKind;
  value: EngineObject;
  drawing: WireDrawing;
  locked: boolean;
  line: boolean;
  text: boolean;
}

const OBJECT_KINDS = new Set<string>(['shape', 'image', 'chart', 'table']);

export const LINE_PRESETS = /^(line|lineWithArrow|lineWithTwoArrows|straightConnector1|bentConnector[2-5]\w*|curvedConnector[2-5]\w*|spline|polyline1|polyline2|arc)$/;

function drawingOf(object: FocusObject): WireDrawing {
  const value = object.value;
  if (object.kind === 'shape') {
    return {
      Width: value.Width,
      Height: value.Height,
      Rot: value.Rot,
      Locked: value.Locked,
      LockAspect: value.LockAspect,
      FromGroup: value.FromGroup,
      Title: value.Title,
      Description: value.Description,
      ShapeProperties: value as WireShape,
    };
  }
  if (object.kind === 'chart') return {...value, ChartProperties: value.ChartProperties ?? value};
  return value as WireDrawing;
}

const companion = (object: FocusObject) => object.kind === 'shape' && (object.value.FromImage || object.value.FromChart);

function objectOf(objects: FocusObject[]): SlideObject | null {
  const own = objects.filter(object => OBJECT_KINDS.has(object.kind) && !companion(object));
  const found = own.find(object => object.kind !== 'shape') ?? own[own.length - 1];
  if (!found) return null;
  const outline = objects.find(companion);
  const value = found.kind === 'shape' || !outline ? found.value : {...found.value, ShapeProperties: outline.value};
  const type = typeof value.Type === 'string' ? value.Type : '';
  return {
    kind: found.kind as ObjectKind,
    value,
    drawing: drawingOf(found),
    locked: !!value.Locked,
    line: found.kind === 'shape' && (LINE_PRESETS.test(type) || !!value.Stroke?.CanChangeArrows || !!value.CanChangeArrows),
    text: objects.some(object => object.kind === 'paragraph'),
  };
}

export function useSlideObject<T>(select: (object: SlideObject | null) => T): T {
  return useEngineValue('asc_onFocusObject', args => select(objectOf(focusObjects(args))), select(null));
}

export function currentSlideObject(engine: EngineHandle): SlideObject | null {
  return objectOf(focusObjects(engine.store.get('asc_onFocusObject') ?? []));
}

const SHAPE_LEVEL = new Set(['RotAdd', 'Rot', 'FlipHInvert', 'FlipVInvert', 'FlipH', 'FlipV']);

export function applyToObject(engine: EngineHandle, fields: Record<string, unknown>) {
  const object = currentSlideObject(engine);
  const {ShapeProperties, ...rest} = fields as {ShapeProperties?: Record<string, unknown>} & Record<string, unknown>;
  const onlyTransform = Object.keys(rest).every(key => SHAPE_LEVEL.has(key));
  if (object?.kind === 'shape' || ShapeProperties || onlyTransform) {
    const inner = ShapeProperties ? {...(ShapeProperties as Record<string, unknown>)} : {};
    delete inner.__c;
    delete inner.__new;
    return engine.client.call('ShapeApply', shapeProps({...inner, ...rest}));
  }
  return engine.client.call('ImgApply', imgProps(rest));
}

export const SLIDE_DRAWINGS: DrawingAdapter = {
  useDrawing: () => useSlideObject(object => object?.drawing ?? null),
  apply: applyToObject,
  editableSize: true,
  advanced: false,
};

export function strokeOf(object: SlideObject | null): WireStroke | null {
  return (object?.kind === 'shape' ? object.value.Stroke : object?.value.ShapeProperties?.Stroke) ?? null;
}

export function fillOf(object: SlideObject | null) {
  if (object?.kind !== 'shape') return null;
  return isTextArtShape(object.value) ? object.value.TextArtProperties?.Fill : object.value.Fill;
}

export function fillHex(object: SlideObject | null): string | null {
  const fill = fillOf(object);
  if (!fill || fill.Type !== FILL.Solid) return null;
  return hexFromWire(fill.Fill?.Color);
}

export function lineHex(object: SlideObject | null): string | null {
  const stroke = strokeOf(object);
  if (!stroke || stroke.Type === STROKE.None) return null;
  return hexFromWire(stroke.Color);
}
