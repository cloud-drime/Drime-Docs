import {message, MessageDescriptor} from '../i18n';

export const CHART = {
  column: 0,
  columnStacked: 1,
  columnPercent: 2,
  column3d: 3,
  columnStacked3d: 4,
  columnPercent3d: 5,
  columnPerspective: 6,
  line: 7,
  lineStacked: 8,
  linePercent: 9,
  lineMarkers: 10,
  lineStackedMarkers: 11,
  linePercentMarkers: 12,
  line3d: 13,
  pie: 14,
  pie3d: 15,
  bar: 16,
  barStacked: 17,
  barPercent: 18,
  bar3d: 19,
  barStacked3d: 20,
  barPercent3d: 21,
  area: 22,
  areaStacked: 23,
  areaPercent: 24,
  doughnut: 25,
  stock: 26,
  scatter: 27,
  scatterLine: 28,
  scatterLineMarkers: 29,
  scatterMarkers: 30,
  scatterSmooth: 32,
  scatterSmoothMarkers: 33,
  comboCustom: 38,
  comboColumnLine: 39,
  comboColumnLineSecondary: 40,
  comboAreaColumn: 41,
  radar: 42,
  radarMarkers: 43,
  radarFilled: 44,
} as const;

export type ChartGlyphName =
  | 'column'
  | 'column-stacked'
  | 'column-percent'
  | 'line'
  | 'line-stacked'
  | 'line-percent'
  | 'line-markers'
  | 'line-stacked-markers'
  | 'line-percent-markers'
  | 'pie'
  | 'doughnut'
  | 'bar'
  | 'bar-stacked'
  | 'bar-percent'
  | 'area'
  | 'area-stacked'
  | 'area-percent'
  | 'scatter'
  | 'scatter-line'
  | 'scatter-smooth'
  | 'stock'
  | 'radar'
  | 'radar-filled'
  | 'combo';

export interface ChartTypeEntry {
  type: number;
  glyph: ChartGlyphName;
  label: MessageDescriptor;
  depth?: boolean;
}

export interface ChartTypeGroup {
  id: string;
  label: MessageDescriptor;
  types: ChartTypeEntry[];
}

export const CHART_GROUPS: ChartTypeGroup[] = [
  {
    id: 'column',
    label: message('Column'),
    types: [
      {type: CHART.column, glyph: 'column', label: message('Clustered column')},
      {type: CHART.columnStacked, glyph: 'column-stacked', label: message('Stacked column')},
      {type: CHART.columnPercent, glyph: 'column-percent', label: message('100% Stacked column')},
    ],
  },
  {
    id: 'line',
    label: message('Line'),
    types: [
      {type: CHART.line, glyph: 'line', label: message('Line')},
      {type: CHART.lineStacked, glyph: 'line-stacked', label: message('Stacked line')},
      {type: CHART.linePercent, glyph: 'line-percent', label: message('100% Stacked line')},
      {type: CHART.lineMarkers, glyph: 'line-markers', label: message('Line with markers')},
      {type: CHART.lineStackedMarkers, glyph: 'line-stacked-markers', label: message('Stacked line with markers')},
      {type: CHART.linePercentMarkers, glyph: 'line-percent-markers', label: message('100% Stacked line with markers')},
    ],
  },
  {
    id: 'pie',
    label: message('Pie'),
    types: [
      {type: CHART.pie, glyph: 'pie', label: message('Pie')},
      {type: CHART.doughnut, glyph: 'doughnut', label: message('Doughnut')},
    ],
  },
  {
    id: 'bar',
    label: message('Bar'),
    types: [
      {type: CHART.bar, glyph: 'bar', label: message('Clustered bar')},
      {type: CHART.barStacked, glyph: 'bar-stacked', label: message('Stacked bar')},
      {type: CHART.barPercent, glyph: 'bar-percent', label: message('100% Stacked bar')},
    ],
  },
  {
    id: 'area',
    label: message('Area'),
    types: [
      {type: CHART.area, glyph: 'area', label: message('Area')},
      {type: CHART.areaStacked, glyph: 'area-stacked', label: message('Stacked area')},
      {type: CHART.areaPercent, glyph: 'area-percent', label: message('100% Stacked area')},
    ],
  },
  {
    id: 'scatter',
    label: message('Scatter'),
    types: [{type: CHART.scatter, glyph: 'scatter', label: message('Scatter')}],
  },
];

export const MORE_CHARTS: ChartTypeEntry[] = [
  {type: CHART.column3d, glyph: 'column', depth: true, label: message('3-D Clustered column')},
  {type: CHART.columnStacked3d, glyph: 'column-stacked', depth: true, label: message('3-D Stacked column')},
  {type: CHART.columnPercent3d, glyph: 'column-percent', depth: true, label: message('3-D 100% Stacked column')},
  {type: CHART.columnPerspective, glyph: 'column', depth: true, label: message('3-D column')},
  {type: CHART.line3d, glyph: 'line', depth: true, label: message('3-D line')},
  {type: CHART.pie3d, glyph: 'pie', depth: true, label: message('3-D pie')},
  {type: CHART.bar3d, glyph: 'bar', depth: true, label: message('3-D Clustered bar')},
  {type: CHART.barStacked3d, glyph: 'bar-stacked', depth: true, label: message('3-D Stacked bar')},
  {type: CHART.barPercent3d, glyph: 'bar-percent', depth: true, label: message('3-D 100% Stacked bar')},
  {type: CHART.scatterSmoothMarkers, glyph: 'scatter-smooth', label: message('Scatter with smooth lines and markers')},
  {type: CHART.scatterSmooth, glyph: 'scatter-smooth', label: message('Scatter with smooth lines')},
  {type: CHART.scatterLineMarkers, glyph: 'scatter-line', label: message('Scatter with straight lines and markers')},
  {type: CHART.scatterLine, glyph: 'scatter-line', label: message('Scatter with straight lines')},
  {type: CHART.stock, glyph: 'stock', label: message('Stock')},
  {type: CHART.radar, glyph: 'radar', label: message('Radar')},
  {type: CHART.radarMarkers, glyph: 'radar', label: message('Radar with markers')},
  {type: CHART.radarFilled, glyph: 'radar-filled', label: message('Filled radar')},
  {type: CHART.comboColumnLine, glyph: 'combo', label: message('Clustered column - line')},
  {type: CHART.comboColumnLineSecondary, glyph: 'combo', label: message('Clustered column - line on secondary axis')},
  {type: CHART.comboAreaColumn, glyph: 'combo', label: message('Stacked area - clustered column')},
  {type: CHART.comboCustom, glyph: 'combo', label: message('Custom combination')},
];

export const ALL_CHART_TYPES: ChartTypeEntry[] = [...CHART_GROUPS.flatMap(group => group.types), ...MORE_CHARTS];

export const COMBO_CHART_TYPES: number[] = [CHART.comboColumnLine, CHART.comboColumnLineSecondary, CHART.comboAreaColumn, CHART.comboCustom];

export function chartTypeEntry(type: number | null | undefined): ChartTypeEntry | null {
  return ALL_CHART_TYPES.find(entry => entry.type === type) ?? null;
}
