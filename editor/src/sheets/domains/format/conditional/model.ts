import {message, type MessageDescriptor} from '../../../../i18n';

export const CF = {
  aboveAverage: 0,
  beginsWith: 1,
  cellIs: 2,
  colorScale: 3,
  containsBlanks: 4,
  containsErrors: 5,
  containsText: 6,
  dataBar: 7,
  duplicateValues: 8,
  expression: 9,
  iconSet: 10,
  notContainsBlanks: 11,
  notContainsErrors: 12,
  notContainsText: 13,
  timePeriod: 14,
  top10: 15,
  uniqueValues: 16,
  endsWith: 17,
} as const;

export const OP = {
  between: 1,
  equal: 4,
  greaterThan: 5,
  greaterThanOrEqual: 6,
  lessThan: 7,
  lessThanOrEqual: 8,
  notBetween: 9,
  notEqual: 11,
} as const;

export interface RuleFormat {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikeout?: boolean;
  fontColor?: string | null;
  fillColor?: string | null;
  border?: {preset: string; style: string; color: string | null} | null;
  numFormat?: {type: number; decimals?: number; separator?: boolean};
  numType?: number | null;
  fresh?: boolean;
  clear?: boolean;
}

export interface ValuePoint {
  type: number;
  value: string;
  color?: string;
  gte?: boolean;
}

export interface BarSettings {
  min: ValuePoint;
  max: ValuePoint;
  gradient: boolean;
  color: string;
  negativeColor: string;
  negativeSame: boolean;
  border: string | null;
  negativeBorder: string | null;
  negativeBorderSame: boolean;
  direction: number;
  showValue: boolean;
  axis: number;
  axisColor: string;
}

interface IconSettings {
  set: number;
  reverse: boolean;
  showValue: boolean;
  points: ValuePoint[];
  custom: {set: number; id: number}[] | null;
}

export interface RuleData {
  id?: string;
  type: number;
  priority?: number;
  range?: string;
  activeSheet?: boolean;
  locked?: boolean;
  visible?: boolean;
  preview?: string | null;
  format?: RuleFormat | null;
  text?: string;
  period?: string;
  above?: boolean;
  equal?: boolean;
  stdDev?: number;
  bottom?: boolean;
  percent?: boolean;
  rank?: number;
  operator?: number;
  value1?: string;
  value2?: string;
  scale?: ValuePoint[];
  bar?: BarSettings;
  icons?: IconSettings;
}

export type Category = 'value' | 'top' | 'average' | 'text' | 'date' | 'blank' | 'duplicate' | 'scale2' | 'scale3' | 'bar' | 'icons' | 'formula';

export const OPERATORS: {value: number; label: MessageDescriptor; sign: string}[] = [
  {value: OP.greaterThan, label: message('Greater than'), sign: '>'},
  {value: OP.greaterThanOrEqual, label: message('Greater than or equal to'), sign: '>='},
  {value: OP.lessThan, label: message('Less than'), sign: '<'},
  {value: OP.lessThanOrEqual, label: message('Less than or equal to'), sign: '<='},
  {value: OP.equal, label: message('Equal to'), sign: '='},
  {value: OP.notEqual, label: message('Not equal to'), sign: '<>'},
  {value: OP.between, label: message('Between'), sign: ''},
  {value: OP.notBetween, label: message('Not between'), sign: ''},
];

export const AVERAGE_RULES: {value: number; label: MessageDescriptor}[] = [
  {value: 0, label: message('Above average')},
  {value: 1, label: message('Below average')},
  {value: 2, label: message('Equal to or above average')},
  {value: 3, label: message('Equal to or below average')},
  {value: 4, label: message('1 standard deviation above average')},
  {value: 5, label: message('1 standard deviation below average')},
  {value: 6, label: message('2 standard deviations above average')},
  {value: 7, label: message('2 standard deviations below average')},
  {value: 8, label: message('3 standard deviations above average')},
  {value: 9, label: message('3 standard deviations below average')},
];

export const TEXT_RULES: {value: number; label: MessageDescriptor}[] = [
  {value: CF.containsText, label: message('Contains')},
  {value: CF.notContainsText, label: message('Does not contain')},
  {value: CF.beginsWith, label: message('Begins with')},
  {value: CF.endsWith, label: message('Ends with')},
];

export const DATE_RULES: {value: string; label: MessageDescriptor}[] = [
  {value: 'yesterday', label: message('Yesterday')},
  {value: 'today', label: message('Today')},
  {value: 'tomorrow', label: message('Tomorrow')},
  {value: 'last7Days', label: message('In the last 7 days')},
  {value: 'lastWeek', label: message('Last week')},
  {value: 'thisWeek', label: message('This week')},
  {value: 'nextWeek', label: message('Next week')},
  {value: 'lastMonth', label: message('Last month')},
  {value: 'thisMonth', label: message('This month')},
  {value: 'nextMonth', label: message('Next month')},
];

export const BLANK_RULES: {value: number; label: MessageDescriptor}[] = [
  {value: CF.containsBlanks, label: message('Contains blanks')},
  {value: CF.notContainsBlanks, label: message('Does not contain blanks')},
  {value: CF.containsErrors, label: message('Contains errors')},
  {value: CF.notContainsErrors, label: message('Does not contain errors')},
];

export const DUPLICATE_RULES: {value: number; label: MessageDescriptor}[] = [
  {value: CF.duplicateValues, label: message('Duplicate values')},
  {value: CF.uniqueValues, label: message('Unique values')},
];
