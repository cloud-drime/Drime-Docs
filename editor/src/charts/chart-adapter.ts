export interface ChartHeadingFormat {
  font: string | null;
  size: number | null;
  bold: boolean;
  italic: boolean;
  underline: boolean;
}

export interface ChartSeriesRow {
  id: string;
  name: string | null;
  color: string | null;
  range: string | null;
  nameRange?: string | null;
  xRange?: string | null;
}

export type ChartSplit = 'rows' | 'columns';

export interface ChartModel {
  type: number;
  locked: boolean;
  heading: boolean;
  title: string;
  format: ChartHeadingFormat | null;
  legend: boolean;
  background: string | null;
  border: string | null;
  series: ChartSeriesRow[];
  slices: boolean;
  range: string | null;
  split?: ChartSplit | null;
  labels?: string | null;
  scatter?: boolean;
  dataSeries?: ChartSeriesRow[];
}

export type ChartRangeField = 'range' | 'labels' | 'values' | 'name' | 'x' | 'new';

export interface ChartRangeTarget {
  field: ChartRangeField;
  index?: number;
}

export interface ChartRangePicker {
  active: ChartRangeTarget | null;
  value: string;
  error: string | null;
  start(target: ChartRangeTarget): void;
  type(value: string): void;
  commit(): void;
  cancel(): void;
}

export interface ChartDataSource {
  setRange?(range: string): void;
  setSplit?(split: ChartSplit): void;
  addSeries?(): void;
  setSeriesRange?(index: number, range: string): void;
  removeSeries?(index: number): void;
  moveSeries?(from: number, to: number): void;
  editData?(): void;
  picker?: ChartRangePicker;
}

export interface ChartAdapter {
  chart: ChartModel | null;
  fonts: string[];
  setType(type: number): void;
  setHeading(visible: boolean): void;
  setTitle(text: string): void;
  setFormat(format: Partial<ChartHeadingFormat>): void;
  setLegend(visible: boolean): void;
  setBackground(color: string | null): void;
  setBorder(color: string | null): void;
  setSeriesColor(index: number, color: string): void;
  data: ChartDataSource;
}
