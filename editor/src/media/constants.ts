export const WRAP = {Inline: 0, Square: 1, Tight: 2, Through: 3, TopAndBottom: 4, Behind: 5, InFront: 6} as const;

export const SELECT_ELEMENT = {Paragraph: 0, Table: 1, Image: 2, Math: 10} as const;

export const FILL = {None: 0, Blip: 1, NoFill: 2, Solid: 3, Grad: 4, Pattern: 5, Grp: 6} as const;
export const BLIP = {Stretch: 1, Tile: 2} as const;
export const GRAD = {Linear: 1, Path: 2} as const;
export const STROKE = {None: 0, Color: 1} as const;

export function isTextArtShape(shape: {TextArtProperties?: unknown; Fill?: {Type?: number | null} | null; Stroke?: {Type?: number | null} | null}) {
  return !!shape.TextArtProperties && shape.Fill?.Type === FILL.NoFill && shape.Stroke?.Type === STROKE.None;
}

export const COLOR = {None: 0, Srgb: 1, Prst: 2, Scheme: 3} as const;
export const CAP = {Flat: 0, Round: 1, Square: 2} as const;
export const JOIN = {Round: 1, Bevel: 2, Miter: 3} as const;
export const LINE_BEGIN = {None: 0, Arrow: 1, Diamond: 2, Oval: 3, Stealth: 4, Triangle: 5} as const;
export const LINE_SIZE = {
  small_small: 0,
  small_mid: 1,
  small_large: 2,
  mid_small: 3,
  mid_mid: 4,
  mid_large: 5,
  large_small: 6,
  large_mid: 7,
  large_large: 8,
} as const;

export const RELATIVE_H = {
  Character: 0,
  Column: 1,
  InsideMargin: 2,
  LeftMargin: 3,
  Margin: 4,
  OutsideMargin: 5,
  Page: 6,
  RightMargin: 7,
} as const;
export const RELATIVE_V = {
  BottomMargin: 0,
  InsideMargin: 1,
  Line: 2,
  Margin: 3,
  OutsideMargin: 4,
  Page: 5,
  Paragraph: 6,
  TopMargin: 7,
} as const;
export const ALIGN_H = {Center: 0, Inside: 1, Left: 2, Outside: 3, Right: 4} as const;
export const ALIGN_V = {Bottom: 0, Center: 1, Inside: 2, Outside: 3, Top: 4} as const;

export const SHAPE_ALIGN = {Left: 0, Right: 1, Top: 2, Bottom: 3, Center: 4, Middle: 5} as const;
export const ALIGN_TO = {Selected: 0, Page: 2, Margin: 3} as const;
export const LEVEL = {BringToFront: 0, BringForward: 1, SendToBack: 2, BringBackward: 3} as const;
export const CELL_ANCHOR = {Absolute: 0, OneCell: 1, TwoCell: 2} as const;

export const CHART_TYPE = {
  barNormal: 0,
  barStacked: 1,
  barStackedPer: 2,
  barNormal3d: 3,
  barStacked3d: 4,
  barStackedPer3d: 5,
  barNormal3dPerspective: 6,
  lineNormal: 7,
  lineStacked: 8,
  lineStackedPer: 9,
  lineNormalMarker: 10,
  lineStackedMarker: 11,
  lineStackedPerMarker: 12,
  line3d: 13,
  pie: 14,
  pie3d: 15,
  hBarNormal: 16,
  hBarStacked: 17,
  hBarStackedPer: 18,
  hBarNormal3d: 19,
  hBarStacked3d: 20,
  hBarStackedPer3d: 21,
  areaNormal: 22,
  areaStacked: 23,
  areaStackedPer: 24,
  doughnut: 25,
  stock: 26,
  scatter: 27,
  scatterLine: 28,
  scatterLineMarker: 29,
  scatterMarker: 30,
  scatterNone: 31,
  scatterSmooth: 32,
  scatterSmoothMarker: 33,
  surfaceNormal: 34,
  surfaceWireframe: 35,
  contourNormal: 36,
  contourWireframe: 37,
  comboCustom: 38,
  comboBarLine: 39,
  comboBarLineSecondary: 40,
  comboAreaBar: 41,
  radar: 42,
  radarMarker: 43,
  radarFilled: 44,
} as const;

export const LINE_LIKE_TYPES: number[] = [
  CHART_TYPE.lineNormal,
  CHART_TYPE.lineStacked,
  CHART_TYPE.lineStackedPer,
  CHART_TYPE.lineNormalMarker,
  CHART_TYPE.lineStackedMarker,
  CHART_TYPE.lineStackedPerMarker,
  CHART_TYPE.scatter,
  CHART_TYPE.scatterSmoothMarker,
  CHART_TYPE.scatterSmooth,
  CHART_TYPE.scatterLineMarker,
  CHART_TYPE.scatterLine,
];

export const TITLE_POS = {none: 0, overlay: 1, noOverlay: 2} as const;
export const LEGEND_POS = {none: 0, left: 1, top: 2, right: 3, bottom: 4, leftOverlay: 5, rightOverlay: 6, layout: 7, topRight: 8} as const;
export const LABEL_POS = {none: 0, b: 1, bestFit: 2, ctr: 3, inBase: 4, inEnd: 5, l: 6, outEnd: 7, r: 8, t: 9} as const;
export const GRIDLINES = {none: 0, major: 1, minor: 2, majorMinor: 3} as const;
export const TICK_MARK = {Cross: 0, In: 1, None: 2, Out: 3} as const;
export const TICK_LABEL_POS = {High: 0, Low: 1, NextTo: 2, None: 3} as const;
export const AXIS_TYPE = {date: 0, cat: 1, val: 2, ser: 3} as const;
export const VAL_RULE = {auto: 0, fixed: 1} as const;
export const CROSSES_RULE = {auto: 0, maxValue: 1, value: 2, minValue: 3} as const;
export const DISPLAY_UNITS = {
  none: 0,
  BILLIONS: 1,
  HUNDRED_MILLIONS: 2,
  HUNDREDS: 3,
  HUNDRED_THOUSANDS: 4,
  MILLIONS: 5,
  TEN_MILLIONS: 6,
  TEN_THOUSANDS: 7,
  TRILLIONS: 8,
  THOUSANDS: 10,
} as const;
export const BETWEEN_LABELS = {auto: 0, manual: 1} as const;
export const LABELS_POSITION = {byDivisions: 0, betweenDivisions: 1} as const;

export const UPLOAD_ERROR = {FileRequest: -7, UplImageSize: -9, UplImageExt: -10, UplImageFileCount: -11, UplImageUrl: -13, Unknown: -1} as const;

export const TEXT_FIT_AUTO = 1;
export const TEXT_FIT_NO = 0;
