import {isTextArtShape} from './constants';

export interface WireDrawing {
  __c?: string;
  __h?: number;
  Width?: number;
  Height?: number;
  WrappingStyle?: number;
  CanBeFlow?: boolean;
  FromGroup?: boolean;
  Locked?: boolean;
  Rot?: number;
  LockAspect?: boolean;
  Transparent?: number | null;
  IsCrop?: boolean;
  ImageUrl?: string | null;
  PluginGuid?: string | null;
  Title?: string | null;
  Description?: string | null;
  AllowOverlap?: boolean | null;
  Paddings?: WirePaddings | null;
  PositionH?: WirePosition | null;
  PositionV?: WirePosition | null;
  SizeRelH?: WirePosition | null;
  SizeRelV?: WirePosition | null;
  ShapeProperties?: WireShape | null;
  ChartProperties?: unknown;
  CropOriginSize?: unknown;
  Anchor?: number | null;
}

interface WirePaddings {
  Left?: number | null;
  Right?: number | null;
  Top?: number | null;
  Bottom?: number | null;
}

export interface WirePosition {
  UseAlign?: boolean;
  Percent?: boolean;
  RelativeFrom?: number;
  Align?: number;
  Value?: number;
}

export interface WireColor {
  __c?: string;
  Type?: number;
  R?: number;
  G?: number;
  B?: number;
  A?: number;
  Value?: number;
}

export interface WireFillValue {
  Type?: number | null;
  Color?: WireColor | null;
  Colors?: (WireColor | null)[] | null;
  Positions?: (number | null)[] | null;
  GradType?: number | null;
  LinearAngle?: number | null;
  PatternType?: number | null;
  ColorFg?: WireColor | null;
  ColorBg?: WireColor | null;
  TextureId?: number | string | null;
}

export interface WireFill {
  Type?: number | null;
  Transparent?: number | null;
  Fill?: WireFillValue | null;
}

export interface WireStroke {
  Type?: number | null;
  Width?: number | null;
  Color?: WireColor | null;
  Transparent?: number | null;
  PrstDash?: number | null;
  Linejoin?: number | null;
  Linecap?: number | null;
  Linebeginsize?: number | null;
  Linebeginstyle?: number | null;
  Lineendsize?: number | null;
  Lineendstyle?: number | null;
  CanChangeArrows?: boolean;
}

export interface WireShape {
  Type?: string | null;
  CanFill?: boolean;
  FromImage?: boolean;
  FromChart?: boolean;
  FromSmartArt?: boolean;
  FromSmartArtInternal?: boolean;
  CanChangeArrows?: boolean;
  CanEditText?: boolean;
  TextFitType?: number | null;
  TextArtProperties?: WireTextArt | null;
  Fill?: WireFill | null;
  Stroke?: WireStroke | null;
  Shadow?: unknown;
  Paddings?: WirePaddings | null;
}

interface WireTextArt {
  Fill?: WireFill | null;
  Line?: WireStroke | null;
  Form?: string | null;
  Style?: unknown;
}

export type DrawingKind = 'image' | 'shape' | 'chart' | 'textart';

export function drawingKind(drawing: WireDrawing | null | undefined): DrawingKind | null {
  if (!drawing) return null;
  if (drawing.ChartProperties) return 'chart';
  const shape = drawing.ShapeProperties;
  if (shape) return isTextArtShape(shape) ? 'textart' : 'shape';
  return 'image';
}
