export type Wire = Record<string, any>;

export const SELECT_ELEMENT_TABLE = 1;
export const COLOR_TYPE_SRGB = 1;
export const VALIGN = {top: 0, center: 1, bottom: 2} as const;
export const TEXT_DIRECTION = {horizontal: 0, rotateDown: 1, rotateUp: 2} as const;
export const TABLE_LAYOUT = {autoFit: 0, fixed: 1} as const;
export const TABLE_WRAP = {inline: 0, flow: 1} as const;
export const TABLE_ALIGN = {left: 0, center: 1, right: 2} as const;
export const ANCHOR = {margin: 0, page: 1, text: 2} as const;
export const X_ALIGN = {center: 0, left: 2, right: 4} as const;
export const Y_ALIGN = {bottom: 0, center: 1, top: 5} as const;
export const AUTO_FIT = {fixed: 1, content: 2, window: 3} as const;
export const SEPARATOR = {paragraph: 1, tab: 2, symbol: 3} as const;
export const CELL_MARGINS = {useDefault: 0, mixed: 1, own: 2} as const;

export const MM_PER_PT = 25.4 / 72;
export const BORDER_SIZES_PT = [0, 0.5, 1, 1.5, 2.25, 3, 4.5, 6];
export const DEFAULT_BORDER_PT = 0.5;

export type HexColor = string | null;

export function hexToRgb(hex: string) {
  let value = hex.replace('#', '');
  if (value.length === 3) value = value.replace(/(.)/g, '$1$1');
  const parsed = parseInt(value, 16);
  return {R: parsed >> 16, G: (parsed & 0xff00) >> 8, B: parsed & 0xff};
}

export function colorToHex(color: Wire | null | undefined): HexColor {
  if (!color || color.Auto) return null;
  const hex = (channel: unknown) => Number(channel ?? 0).toString(16).padStart(2, '0');
  return `#${hex(color.R)}${hex(color.G)}${hex(color.B)}`;
}

function ascColor(hex: HexColor): Wire {
  if (hex === null) return {__c: 'Asc.asc_CColor', __new: true, Auto: true};
  return {__c: 'Asc.asc_CColor', __new: true, Type: COLOR_TYPE_SRGB, ...hexToRgb(hex), A: 255};
}

function textBorder(visible: boolean, sizePt: number, color: HexColor): Wire {
  if (visible && sizePt > 0) {
    return {__c: 'Asc.asc_CTextBorder', __new: true, Value: 1, Size: sizePt * MM_PER_PT, Color: ascColor(color)};
  }
  return {__c: 'Asc.asc_CTextBorder', __new: true, Value: 0};
}

const SIDE_LETTERS: [string, string][] = [
  ['l', 'Left'],
  ['t', 'Top'],
  ['r', 'Right'],
  ['b', 'Bottom'],
  ['c', 'InsideV'],
  ['m', 'InsideH'],
];

function bordersFor(position: string, sizePt: number, color: HexColor): Wire {
  const visible = position !== '';
  const borders: Wire = {__c: 'Asc.CBorders', __new: true};
  SIDE_LETTERS.forEach(([letter, side]) => {
    if (position.includes(letter) || !visible) borders[side] = textBorder(visible, sizePt, color);
  });
  return borders;
}

export const ALL_SIDES = 'lrtbcm';

export interface BorderStyle {
  pt: number;
  color: HexColor;
  target: string;
}

export interface CurrentBorder {
  pt: number | null;
  color: HexColor | undefined;
}

type SideLine = {Value?: number | null; Size?: number | null; Color?: Wire | null} | null | undefined;

function targetLines(table: Wire, target: string): SideLine[] {
  const borders = table.CellBorders as Wire | null | undefined;
  return SIDE_LETTERS.filter(([letter]) => target.includes(letter))
    .map(([, side]) => borders?.[side] as SideLine)
    .filter(line => line !== null && line !== undefined);
}

const linePt = (line: SideLine): number | null => {
  if (!line || line.Value === null || line.Value === undefined) return null;
  if (line.Value === 0) return 0;
  return line.Size === null || line.Size === undefined ? null : Math.round((line.Size / MM_PER_PT) * 100) / 100;
};

const lineColor = (line: SideLine): HexColor | undefined => {
  if (!line?.Color) return undefined;
  return line.Color.Auto ? null : colorToHex(line.Color);
};

type CellSide = 'Left' | 'Top' | 'Right' | 'Bottom';

export interface CaretBorders {
  sides: Partial<Record<CellSide, Wire | null>>;
  edges: {top: boolean; bottom: boolean; left: boolean; right: boolean};
}

export function caretView(table: Wire | null, caret: CaretBorders | null | undefined): Wire | null {
  if (!table || !caret || table.CellSelect) return table;
  const all = (table.CellBorders as Wire | null | undefined) ?? {};
  const side = (name: CellSide, edge: boolean, outer: string, inner: string) => caret.sides[name] ?? all[edge ? outer : inner] ?? null;
  return {
    ...table,
    CellBorders: {
      Left: side('Left', caret.edges.left, 'Left', 'InsideV'),
      Right: side('Right', caret.edges.right, 'Right', 'InsideV'),
      Top: side('Top', caret.edges.top, 'Top', 'InsideH'),
      Bottom: side('Bottom', caret.edges.bottom, 'Bottom', 'InsideH'),
      InsideH: null,
      InsideV: null,
    },
  };
}

export function currentBorder(table: Wire | null, target: string): CurrentBorder {
  const lines = table ? targetLines(table, target) : [];
  if (!lines.length) return {pt: null, color: undefined};
  const widths = lines.map(linePt);
  const pt = widths.every(width => width !== null && width === widths[0]) ? widths[0] : null;
  const visible = lines.filter(line => line?.Value === 1);
  const colors = visible.map(lineColor);
  const color = colors.length && colors.every(value => value !== undefined && value === colors[0]) ? colors[0] : undefined;
  return {pt, color};
}

export function restyleBorders(table: Wire, change: {pt?: number; color?: HexColor}, style: BorderStyle): Wire {
  const current = table.CellBorders as Wire | null | undefined;
  const fallbackPt = style.pt > 0 ? style.pt : DEFAULT_BORDER_PT;
  const sides = SIDE_LETTERS.filter(([letter]) => style.target.includes(letter));
  const noneVisible = sides.every(([, side]) => (current?.[side] as SideLine)?.Value !== 1);
  const borders: Wire = {__c: 'Asc.CBorders', __new: true};
  sides.forEach(([, side]) => {
    const line = current?.[side] as SideLine;
    const visible = line?.Value === 1;
    const pt = change.pt ?? (visible ? (linePt(line) ?? fallbackPt) : noneVisible ? fallbackPt : 0);
    const known = visible ? lineColor(line) : undefined;
    const color = change.color !== undefined ? change.color : known !== undefined ? known : style.color;
    borders[side] = textBorder(pt > 0, pt, color);
  });
  return tableProps({CellBorders: borders, CellSelect: true});
}

export function background(hex: HexColor): Wire {
  if (hex === null) return {__c: 'Asc.CBackground', __new: true, Value: 1, Color: {__c: 'Asc.asc_CColor', __new: true}};
  return {__c: 'Asc.CBackground', __new: true, Value: 0, Color: ascColor(hex)};
}

export function tableProps(fields: Wire): Wire {
  return {__c: 'Asc.CTableProp', __new: true, ...fields};
}

export function cellBorders(position: string, sizePt: number, color: HexColor): Wire {
  return tableProps({CellBorders: bordersFor(position, sizePt, color), CellSelect: true});
}

export function cellsBackground(hex: HexColor): Wire {
  return tableProps({CellsBackground: background(hex), CellSelect: true});
}

export type LookFlag = 'FirstRow' | 'LastRow' | 'BandHor' | 'FirstCol' | 'LastCol' | 'BandVer';
export const LOOK_FLAGS: LookFlag[] = ['FirstRow', 'LastRow', 'BandHor', 'FirstCol', 'LastCol', 'BandVer'];

export function tableLook(look: Wire | null | undefined, flag?: LookFlag, value?: boolean): Wire {
  const next: Wire = {__c: 'Asc.CTablePropLook', __new: true};
  LOOK_FLAGS.forEach(key => {
    next[key] = key === flag ? !!value : !!look?.[key];
  });
  return tableProps({TableLook: next});
}

export type TableStyleGroup = 'custom' | 'plain' | 'grid' | 'list' | 'lined' | 'other';

export function tableStyleGroup(name: string, type: number): TableStyleGroup {
  if (type !== 0) return 'custom';
  if (/Table Grid/i.test(name)) return 'plain';
  if (/Lined|Bordered/i.test(name)) return 'lined';
  const first = name.split(' ')[0]?.toLowerCase();
  if (first === 'plain' || first === 'grid' || first === 'list') return first;
  return 'other';
}

export const TABLE_STYLE_GROUP_ORDER: TableStyleGroup[] = ['custom', 'plain', 'grid', 'list', 'lined', 'other'];

export function borderPx(pt: number) {
  if (pt === 0) return 0;
  if (pt < 0.6) return 0.5;
  if (pt <= 1) return 1;
  if (pt <= 1.5) return 2;
  if (pt <= 2.25) return 3;
  if (pt <= 3) return 4;
  if (pt <= 4.5) return 6;
  return 8;
}

export const roundCm = (value: number) => Math.round(value * 100) / 100;
export const mmToCm = (mm: number | null | undefined) => (mm === null || mm === undefined ? null : roundCm(mm / 10));
export const cmToMm = (cm: number) => cm * 10;
