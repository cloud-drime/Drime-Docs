import {ANCHOR, background, borderPx, CELL_MARGINS, cmToMm, COLOR_TYPE_SRGB, DEFAULT_BORDER_PT, type HexColor, hexToRgb, MM_PER_PT, mmToCm, roundCm, TABLE_ALIGN, TABLE_LAYOUT, TABLE_WRAP, VALIGN, type Wire, X_ALIGN, Y_ALIGN} from './table-wire.ts';

export type Side = 'Left' | 'Top' | 'Right' | 'Bottom' | 'InsideH' | 'InsideV';
export const SIDES: Side[] = ['Left', 'Top', 'Right', 'Bottom', 'InsideH', 'InsideV'];
export type MarginSide = 'Left' | 'Right' | 'Top' | 'Bottom';
export type Margins = Record<MarginSide, number | null>;
type BorderLine = {Value: number | null; Size: number | null; Color: Wire | null; Space?: number | null};
type Sides = Partial<Record<Side, BorderLine | null>>;
type CheckState = boolean | 'indeterminate';

const NEW_LINE = (): BorderLine => ({Value: 1, Size: 0.5 * MM_PER_PT, Color: {R: 0, G: 0, B: 0, Type: COLOR_TYPE_SRGB, A: 255}, Space: 0});

function readSides(wire: Wire | null | undefined): Sides {
  const sides: Sides = {};
  SIDES.forEach(side => {
    const line = wire?.[side];
    sides[side] = line ? {Value: line.Value ?? null, Size: line.Size ?? null, Color: line.Color ?? null, Space: line.Space ?? null} : null;
  });
  return sides;
}

function lineToWire(line: BorderLine | null | undefined): Wire | null {
  if (!line) return null;
  const wire: Wire = {__c: 'Asc.asc_CTextBorder', __new: true, Value: line.Value, Size: line.Size, Space: line.Space ?? 0};
  if (line.Color) {
    const {R, G, B, A, Type, Value, Auto} = line.Color;
    wire.Color = {__c: 'Asc.asc_CColor', __new: true, R, G, B, A: A ?? 255, Type: Type ?? COLOR_TYPE_SRGB, Value, Auto: !!Auto};
  } else {
    wire.Color = null;
  }
  return wire;
}

function sidesToWire(sides: Sides): Wire {
  const wire: Wire = {__c: 'Asc.CBorders', __new: true};
  SIDES.forEach(side => {
    if (sides[side] !== undefined) wire[side] = lineToWire(sides[side]);
  });
  return wire;
}

export function lineStyle(line: BorderLine | null | undefined) {
  if (!line || line.Value === null || line.Size === null || line.Color === null) return null;
  if (line.Value !== 1) return {px: 0, color: '#000000'};
  const pt = line.Size / MM_PER_PT;
  const {R, G, B} = line.Color;
  return {px: borderPx(pt), color: rgbHex(R, G, B)};
}

function rgbHex(r: number, g: number, b: number) {
  const hex = (channel: number) => Number(channel ?? 0).toString(16).padStart(2, '0');
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

export type DiagramTarget = {frame: 'table'; side: Exclude<Side, 'InsideH' | 'InsideV'>} | {frame: 'cell'; side: Side};

function mergedWidth(current: number, percent: boolean, pageCm: number): number {
  return roundCm(percent ? (100 * current) / pageCm : (pageCm * current) / 100);
}

export interface PositionValues {
  x: Record<number, number>;
  y: Record<number, number>;
}

export class TablePropertiesModel {
  changed: Wire;

  readonly allTable: boolean;
  readonly pageWidth: number;
  readonly stylerRows: number;
  readonly stylerColumns: number;
  readonly original: Wire;
  readonly positions: PositionValues;

  widthEnabled = false;
  width = 10;
  widthPercent = false;
  autofit = false;
  autofitDisabled = false;
  tableMargins: Margins = {Left: 0.19, Right: 0.19, Top: 0, Bottom: 0};
  tableMarginsChanged = false;
  spacingEnabled = false;
  spacing = 0.5;

  rowHeight: number | null = null;
  repeatHeader: boolean | null = false;
  canSplit: boolean | null = true;

  cellWidthState: CheckState = false;
  cellWidth = 10;
  cellWidthPercent = false;
  cellMarginsState: CheckState = true;
  cellMargins: Margins = {Left: 0.19, Right: 0.19, Top: null, Bottom: null};
  wrapText = true;
  vAlign: number | null = VALIGN.top;
  direction: number | undefined;

  borderPt = DEFAULT_BORDER_PT;
  borderColor: HexColor = null;
  tableBorders: Sides = {};
  cellBorders: Sides = {};
  changedTableBorders: Sides | null | undefined = undefined;
  changedCellBorders: Sides | null | undefined = undefined;
  tableColor: HexColor = null;
  cellColor: HexColor = null;
  private cellBackground: Wire | null = null;

  wrap = TABLE_WRAP.inline as number;
  canBeFlow = false;
  align = TABLE_ALIGN.left as number;
  indent = 0;
  distance: Margins = {Left: 1, Right: 0.19, Top: 1, Bottom: 1};

  horizontalMode: 'align' | 'position' = 'align';
  verticalMode: 'align' | 'position' = 'align';
  hAlign = X_ALIGN.left as number;
  hAlignFrom = ANCHOR.margin as number;
  hPositionFrom = ANCHOR.margin as number;
  tableVAlign = Y_ALIGN.top as number;
  vAlignFrom = ANCHOR.margin as number;
  vPositionFrom = ANCHOR.margin as number;
  x = 1;
  y = 1;
  moveWithText = false;
  overlap: CheckState = false;
  private xChanged = false;
  private yChanged = false;
  private fromWrapInline = false;
  private verticalChanged = false;
  private horizontalChanged = false;
  private alignChanged = false;

  altTitle = '';
  altDescription = '';
  private altTitleChanged = false;
  private altDescriptionChanged = false;

  constructor(table: Wire, positions: PositionValues) {
    this.original = table;
    this.positions = positions;
    this.allTable = !table.CellSelect;
    this.pageWidth = mmToCm(table.PercentFullWidth) || 21;
    this.stylerRows = table.CellBorders?.InsideH === null && table.CellSelect === true ? 1 : 2;
    this.stylerColumns = table.CellBorders?.InsideV === null && table.CellSelect === true ? 1 : 2;
    this.applyDefaults(table);
    this.changed = {__c: 'Asc.CTableProp', __new: true, CellSelect: !this.allTable};
  }

  private applyDefaults(props: Wire) {
    const tableWidth = props.Width ?? null;
    if (tableWidth !== null) this.width = tableWidth > 0 ? (mmToCm(tableWidth) as number) : -tableWidth;
    this.widthPercent = tableWidth !== null && tableWidth < 0;
    this.widthEnabled = tableWidth !== null;

    const tableSpacing = props.Spacing ?? null;
    if (tableSpacing !== null) this.spacing = mmToCm(tableSpacing) as number;
    this.spacingEnabled = tableSpacing !== null;

    this.autofitDisabled = props.TableLayout === undefined;
    this.autofit = props.TableLayout === TABLE_LAYOUT.autoFit;

    const defaults = props.DefaultMargins;
    if (defaults) {
      this.tableMargins = {Left: mmToCm(defaults.Left), Right: mmToCm(defaults.Right), Top: mmToCm(defaults.Top), Bottom: mmToCm(defaults.Bottom)};
    }
    const cell = props.CellMargins;
    let flag: number | undefined;
    if (cell) {
      this.cellMargins = {Left: mmToCm(cell.Left), Right: mmToCm(cell.Right), Top: mmToCm(cell.Top), Bottom: mmToCm(cell.Bottom)};
      flag = cell.Flag;
      this.cellMarginsState = flag === CELL_MARGINS.mixed ? 'indeterminate' : flag === CELL_MARGINS.useDefault;
    }
    if (flag === CELL_MARGINS.useDefault) {
      (['Left', 'Top', 'Right', 'Bottom'] as MarginSide[]).forEach(side => {
        if (this.cellMargins[side] === null) this.cellMargins[side] = this.tableMargins[side];
      });
    }

    this.rowHeight = mmToCm(props.RowHeight);
    this.repeatHeader = props.RowsInHeader ?? false;
    this.canSplit = props.CanSplitRow ?? true;

    const cellWidth = props.CellsWidth ?? null;
    this.cellWidthPercent = cellWidth !== null && cellWidth < 0;
    if (cellWidth !== null) this.cellWidth = cellWidth > 0 ? (mmToCm(cellWidth) as number) : -cellWidth;
    this.cellWidthState = props.CellsWidthNotEqual ? 'indeterminate' : cellWidth !== null;
    this.wrapText = !props.CellsNoWrap;
    this.vAlign = props.CellsVAlign ?? VALIGN.top;
    this.direction = props.CellsTextDirection;

    this.wrap = props.TableWrap ?? TABLE_WRAP.inline;
    this.fromWrapInline = this.wrap === TABLE_WRAP.inline;
    this.canBeFlow = !!props.CanBeFlow;
    if (props.TableAlignment !== null && props.TableAlignment !== undefined) {
      this.align = props.TableAlignment;
      this.indent = props.TableAlignment !== TABLE_ALIGN.left ? 0 : (mmToCm(props.TableIndent) ?? 0);
    }
    this.alignChanged = false;

    const paddings = props.TablePaddings;
    if (paddings) {
      this.distance = {Top: mmToCm(paddings.Top), Left: mmToCm(paddings.Left), Bottom: mmToCm(paddings.Bottom), Right: mmToCm(paddings.Right)};
    }

    const anchors = [ANCHOR.margin, ANCHOR.page, ANCHOR.text] as number[];
    const positionH = props.PositionH;
    if (positionH) {
      if (anchors.includes(positionH.RelativeFrom)) {
        this.hPositionFrom = positionH.RelativeFrom;
        this.hAlignFrom = positionH.RelativeFrom;
      }
      if (positionH.UseAlign) {
        if ([X_ALIGN.left, X_ALIGN.center, X_ALIGN.right].includes(positionH.Align)) this.hAlign = positionH.Align;
        this.x = mmToCm(this.positions.x[this.hPositionFrom]) ?? 0;
      } else {
        this.horizontalMode = 'position';
        this.x = mmToCm(positionH.Value) ?? 0;
      }
    } else {
      this.x = mmToCm(this.positions.x[this.hPositionFrom]) ?? 0;
    }
    const positionV = props.PositionV;
    if (positionV) {
      if (anchors.includes(positionV.RelativeFrom)) {
        this.vAlignFrom = positionV.RelativeFrom;
        this.vPositionFrom = positionV.RelativeFrom;
      }
      if (positionV.RelativeFrom === ANCHOR.text) this.moveWithText = true;
      if (positionV.UseAlign) {
        if ([Y_ALIGN.top, Y_ALIGN.center, Y_ALIGN.bottom].includes(positionV.Align)) this.tableVAlign = positionV.Align;
        this.y = mmToCm(this.positions.y[this.vPositionFrom]) ?? 0;
      } else {
        this.verticalMode = 'position';
        this.y = mmToCm(positionV.Value) ?? 0;
      }
    } else {
      this.y = mmToCm(this.positions.y[this.vPositionFrom]) ?? 0;
    }
    this.overlap = props.AllowOverlap === null ? 'indeterminate' : !!props.AllowOverlap;
    this.verticalChanged = false;
    this.horizontalChanged = false;

    this.tableBorders = readSides(props.TableBorders);
    this.cellBorders = readSides(props.CellBorders);
    if (this.allTable) {
      [this.tableBorders, this.cellBorders].forEach(sides => {
        if (!sides.InsideV) sides.InsideV = NEW_LINE();
        if (!sides.InsideH) sides.InsideH = NEW_LINE();
      });
    }

    this.tableColor = solidBackground(props.TableBackground);
    this.cellColor = solidBackground(props.CellsBackground);

    this.altTitle = props.TableCaption ?? '';
    this.altDescription = props.TableDescription ?? '';
  }

  private encodeWidth(value: number, percent: boolean) {
    return percent ? -value : cmToMm(value);
  }

  setWidthEnabled(on: boolean) {
    this.widthEnabled = on;
    this.changed.Width = on && this.width > 0 ? this.encodeWidth(this.width, this.widthPercent) : null;
  }

  setWidth(value: number) {
    this.width = value;
    this.changed.Width = this.encodeWidth(value, this.widthPercent);
  }

  setWidthPercent(percent: boolean) {
    if (percent === this.widthPercent) return;
    this.width = mergedWidth(this.width, percent, this.pageWidth);
    this.widthPercent = percent;
    this.changed.Width = this.encodeWidth(this.width, percent);
  }

  get maxTableWidth() {
    return this.widthPercent ? roundCm((100 * 55.8) / this.pageWidth) : 55.88;
  }

  setAutofit(on: boolean) {
    this.autofit = on;
    this.changed.TableLayout = on ? TABLE_LAYOUT.autoFit : TABLE_LAYOUT.fixed;
  }

  setTableMargin(side: MarginSide, value: number) {
    this.tableMargins[side] = value;
    this.changed.DefaultMargins ??= {__c: 'Asc.asc_CPaddings', __new: true};
    this.changed.DefaultMargins[side] = cmToMm(value);
    this.tableMarginsChanged = true;
  }

  setSpacingEnabled(on: boolean) {
    this.spacingEnabled = on;
    this.changed.Spacing = on && this.spacing > 0 ? cmToMm(this.spacing) : null;
  }

  setSpacing(value: number) {
    this.spacing = value;
    this.changed.Spacing = cmToMm(value);
  }

  setRowHeight(value: number) {
    this.rowHeight = value;
    this.changed.RowHeight = cmToMm(value);
  }

  setRepeatHeader(on: boolean) {
    this.repeatHeader = on;
    this.changed.RowsInHeader = on;
  }

  setCanSplit(on: boolean) {
    this.canSplit = on;
    this.changed.CanSplitRow = on;
  }

  setCellWidthEnabled(on: boolean) {
    this.cellWidthState = on;
    this.changed.CellsWidth = on && this.cellWidth > 0 ? this.encodeWidth(this.cellWidth, this.cellWidthPercent) : null;
  }

  setCellWidth(value: number) {
    this.cellWidth = value;
    this.changed.CellsWidth = this.encodeWidth(value, this.cellWidthPercent);
  }

  setCellWidthPercent(percent: boolean) {
    if (percent === this.cellWidthPercent) return;
    this.cellWidth = mergedWidth(this.cellWidth, percent, this.pageWidth);
    this.cellWidthPercent = percent;
    this.changed.CellsWidth = this.encodeWidth(this.cellWidth, percent);
  }

  toggleCellMargins() {
    const originalFlag = this.original.CellMargins?.Flag;
    const current = this.cellMarginsState;
    let next: CheckState;
    if (current === true) next = originalFlag === CELL_MARGINS.mixed ? 'indeterminate' : false;
    else if (current === 'indeterminate') next = false;
    else next = true;
    this.cellMarginsState = next;
    this.changed.CellMargins ??= {__c: 'Asc.CMargins', __new: true};
    (['Left', 'Top', 'Bottom', 'Right'] as MarginSide[]).forEach(side => {
      const value = this.cellMargins[side];
      this.changed.CellMargins[side] = value !== null ? cmToMm(value) : null;
    });
    this.writeCellFlag();
  }

  setCellMargin(side: MarginSide, value: number) {
    this.cellMargins[side] = value;
    this.changed.CellMargins ??= {__c: 'Asc.CMargins', __new: true};
    this.changed.CellMargins[side] = cmToMm(value);
    this.writeCellFlag();
  }

  private writeCellFlag() {
    const state = this.cellMarginsState;
    this.changed.CellMargins.Flag = state === 'indeterminate' ? CELL_MARGINS.mixed : state ? CELL_MARGINS.useDefault : CELL_MARGINS.own;
  }

  get cellMarginsLocked() {
    return this.cellMarginsState === true;
  }

  syncCellMarginsFromTable() {
    if (this.cellMarginsState === true && this.tableMarginsChanged) this.cellMargins = {...this.tableMargins};
    this.tableMarginsChanged = false;
  }

  setWrapText(on: boolean) {
    this.wrapText = on;
    this.changed.CellsNoWrap = !on;
  }

  setVerticalAlign(value: number) {
    this.vAlign = value;
    this.changed.CellsVAlign = value;
  }

  setTextDirection(value: number) {
    this.direction = value;
    this.changed.CellsTextDirection = value;
  }

  private styleLine(line: BorderLine | null | undefined, visible: boolean) {
    if (!line) return;
    if (visible && this.borderPt > 0) {
      line.Value = 1;
      line.Size = this.borderPt * MM_PER_PT;
      line.Color = this.borderColor === null ? {Auto: true, R: 0, G: 0, B: 0} : {...hexToRgb(this.borderColor), Type: COLOR_TYPE_SRGB, A: 255};
    } else {
      line.Color = {R: 0, G: 0, B: 0};
      line.Value = 0;
    }
  }

  private applyPreset(sides: Sides, letters: string) {
    const has = (letter: string) => letters.includes(letter);
    this.styleLine(sides.Left, has('l'));
    this.styleLine(sides.Top, has('t'));
    this.styleLine(sides.Right, has('r'));
    this.styleLine(sides.Bottom, has('b'));
    this.styleLine(sides.InsideV, has('c'));
    this.styleLine(sides.InsideH, has('m'));
  }

  applyBorderPreset(cell: string, table?: string) {
    if (this.allTable && table === undefined) {
      this.applyPreset(this.tableBorders, cell);
      this.changedTableBorders = null;
    } else {
      this.applyPreset(this.cellBorders, cell);
      this.changedCellBorders = null;
    }
    if (table === undefined) {
      if (this.allTable) {
        this.applyPreset(this.cellBorders, cell);
        this.changedCellBorders = null;
      }
      return;
    }
    const outer = this.tableBorders;
    this.styleLine(outer.Left, table.includes('l'));
    this.styleLine(outer.Top, table.includes('t'));
    this.styleLine(outer.Right, table.includes('r'));
    this.styleLine(outer.Bottom, table.includes('b'));
    this.changedTableBorders = null;
  }

  private sameAsCurrentStyle(line: BorderLine | null | undefined) {
    const style = lineStyle(line);
    if (!style) return false;
    return style.px === borderPx(this.borderPt) && style.color === (this.borderColor ?? '#000000');
  }

  toggleBorder(target: DiagramTarget, spacing: boolean) {
    const frameIsTable = spacing ? target.frame === 'table' : this.allTable;
    const destination = frameIsTable ? this.tableBorders : this.cellBorders;
    const line = destination[target.side];
    if (!line) return;
    this.styleLine(line, !this.sameAsCurrentStyle(line));
    const changedKey = frameIsTable ? 'changedTableBorders' : 'changedCellBorders';
    if (this[changedKey] === undefined) this[changedKey] = {};
    if (this[changedKey]) (this[changedKey] as Sides)[target.side] = {...line};
  }

  diagramLine(target: DiagramTarget, spacing: boolean): BorderLine | null | undefined {
    if (spacing) return (target.frame === 'table' ? this.tableBorders : this.cellBorders)[target.side];
    return (this.allTable ? this.tableBorders : this.cellBorders)[target.side];
  }

  setCellColor(color: HexColor) {
    this.cellColor = color;
    this.cellBackground = background(color);
  }

  setTableColor(color: HexColor) {
    this.tableColor = color;
    this.changed.TableBackground = background(color);
  }

  get innerBordersDisabled() {
    return !this.allTable && this.cellBorders.InsideV === null && this.cellBorders.InsideH === null;
  }

  get inline() {
    return this.wrap === TABLE_WRAP.inline;
  }

  setInline() {
    this.wrap = TABLE_WRAP.inline;
    if (this.alignChanged) {
      if (this.hAlign === X_ALIGN.left) this.align = TABLE_ALIGN.left;
      else if (this.hAlign === X_ALIGN.center) this.align = TABLE_ALIGN.center;
      else if (this.hAlign === X_ALIGN.right) this.align = TABLE_ALIGN.right;
      this.alignChanged = false;
    }
    this.changed.TableWrap = TABLE_WRAP.inline;
    this.changed.TableAlignment = this.align;
    this.changed.TableIndent = cmToMm(this.indent);
  }

  setFlow() {
    if (!this.canBeFlow) return;
    this.wrap = TABLE_WRAP.flow;
    this.changed.TableWrap = TABLE_WRAP.flow;
    this.changed.TableAlignment = null;
    this.changed.TableIndent = null;
    if (this.fromWrapInline && !this.verticalChanged) this.setVerticalMode('position');
    if (this.alignChanged) {
      if (this.align === TABLE_ALIGN.left) this.hAlign = X_ALIGN.left;
      else if (this.align === TABLE_ALIGN.center) this.hAlign = X_ALIGN.center;
      else this.hAlign = X_ALIGN.right;
      this.setHorizontalMode('align');
      const position = this.positionH();
      position.UseAlign = true;
      position.Align = this.hAlign;
      position.RelativeFrom = this.hAlignFrom;
      this.alignChanged = false;
      this.horizontalChanged = true;
    } else if (this.fromWrapInline && !this.horizontalChanged) {
      this.setHorizontalMode('position');
    }
  }

  setAlignment(value: number) {
    this.align = value;
    this.changed.TableAlignment = value;
    this.changed.TableIndent = value === TABLE_ALIGN.left ? cmToMm(this.indent) : 0;
    this.alignChanged = true;
  }

  get indentDisabled() {
    return this.align !== TABLE_ALIGN.left;
  }

  setIndent(value: number) {
    this.indent = value;
    this.changed.TableIndent = cmToMm(value);
  }

  setDistance(side: MarginSide, value: number) {
    this.distance[side] = value;
    this.changed.TablePaddings ??= {__c: 'Asc.asc_CPaddings', __new: true};
    this.changed.TablePaddings[side] = cmToMm(value);
  }

  private positionH(): Wire {
    return (this.changed.PositionH ??= {__c: 'Asc.CTablePositionH', __new: true});
  }

  private positionV(): Wire {
    return (this.changed.PositionV ??= {__c: 'Asc.CTablePositionV', __new: true});
  }

  setHorizontalMode(mode: 'align' | 'position') {
    this.horizontalMode = mode;
    const position = this.positionH();
    if (mode === 'align') {
      position.UseAlign = true;
      position.Align = this.hAlign;
      position.RelativeFrom = this.hAlignFrom;
      this.horizontalChanged = true;
      this.alignChanged = true;
    } else {
      position.UseAlign = false;
      if (!this.xChanged) this.x = mmToCm(this.positions.x[this.hPositionFrom]) ?? 0;
      position.Value = cmToMm(this.x);
      position.RelativeFrom = this.hPositionFrom;
      this.alignChanged = false;
    }
  }

  setHorizontalAlign(value: number) {
    this.hAlign = value;
    const position = this.positionH();
    position.UseAlign = true;
    position.RelativeFrom = this.hAlignFrom;
    position.Align = value;
    this.alignChanged = true;
  }

  setHorizontalRelative(value: number) {
    this.hAlignFrom = value;
    const position = this.positionH();
    position.UseAlign = true;
    position.RelativeFrom = value;
    position.Align = this.hAlign;
  }

  setHorizontalFrom(value: number) {
    this.hPositionFrom = value;
    const position = this.positionH();
    position.UseAlign = false;
    position.RelativeFrom = value;
    if (!this.xChanged) this.x = mmToCm(this.positions.x[value]) ?? 0;
    position.Value = cmToMm(this.x);
  }

  setX(value: number) {
    this.x = value;
    this.xChanged = true;
    const position = this.positionH();
    position.UseAlign = false;
    position.RelativeFrom = this.hPositionFrom;
    position.Value = cmToMm(value);
  }

  setVerticalMode(mode: 'align' | 'position') {
    this.verticalMode = mode;
    const position = this.positionV();
    if (mode === 'align') {
      position.UseAlign = true;
      position.Align = this.tableVAlign;
      position.RelativeFrom = this.vAlignFrom;
      this.verticalChanged = true;
      this.moveWithText = this.vAlignFrom === ANCHOR.text;
    } else {
      position.UseAlign = false;
      if (!this.yChanged) this.y = mmToCm(this.positions.y[this.vPositionFrom]) ?? 0;
      position.Value = cmToMm(this.y);
      position.RelativeFrom = this.vPositionFrom;
      this.moveWithText = this.vPositionFrom === ANCHOR.text;
    }
  }

  setVerticalAlignment(value: number) {
    this.tableVAlign = value;
    const position = this.positionV();
    position.UseAlign = true;
    position.RelativeFrom = this.vAlignFrom;
    position.Align = value;
  }

  setVerticalRelative(value: number) {
    this.vAlignFrom = value;
    const position = this.positionV();
    position.UseAlign = true;
    position.RelativeFrom = value;
    position.Align = this.tableVAlign;
    this.moveWithText = value === ANCHOR.text;
  }

  setVerticalFrom(value: number) {
    this.vPositionFrom = value;
    const position = this.positionV();
    position.UseAlign = false;
    position.RelativeFrom = value;
    if (!this.yChanged) this.y = mmToCm(this.positions.y[value]) ?? 0;
    position.Value = cmToMm(this.y);
    this.moveWithText = value === ANCHOR.text;
  }

  setY(value: number) {
    this.y = value;
    this.yChanged = true;
    const position = this.positionV();
    position.UseAlign = false;
    position.RelativeFrom = this.vPositionFrom;
    position.Value = cmToMm(value);
  }

  setMoveWithText(on: boolean) {
    const anchor = on ? ANCHOR.text : ANCHOR.page;
    if (this.verticalMode === 'position') this.setVerticalFrom(anchor);
    else this.setVerticalRelative(anchor);
    this.moveWithText = on;
  }

  setOverlap(on: boolean) {
    this.overlap = on;
    this.changed.AllowOverlap = on;
  }

  setAltTitle(value: string) {
    this.altTitle = value;
    this.altTitleChanged = true;
  }

  setAltDescription(value: string) {
    this.altDescription = value;
    this.altDescriptionChanged = true;
  }

  build(): Wire {
    const result = {...this.changed};
    if (this.cellBackground) {
      if (this.allTable && (result.Spacing === null || (result.Spacing === undefined && (this.original.Spacing ?? null) === null))) {
        result.CellsBackground = null;
      } else {
        result.CellsBackground = this.cellBackground;
      }
    }
    if (this.changedTableBorders === null) result.TableBorders = sidesToWire(this.tableBorders);
    else if (this.changedTableBorders !== undefined) result.TableBorders = sidesToWire(this.changedTableBorders);

    if (this.changedCellBorders === null) result.CellBorders = sidesToWire(this.cellBorders);
    else if (this.changedCellBorders !== undefined) result.CellBorders = sidesToWire(this.changedCellBorders);

    if (this.altTitleChanged) result.TableCaption = this.altTitle;
    if (this.altDescriptionChanged) result.TableDescription = this.altDescription;
    return result;
  }
}

function solidBackground(value: Wire | null | undefined): HexColor {
  if (!value || value.Value !== 0 || !value.Color || value.Color.Auto) return null;
  return rgbHex(value.Color.R, value.Color.G, value.Color.B);
}
