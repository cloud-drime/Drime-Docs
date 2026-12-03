import {message, type MessageDescriptor} from '../../../../i18n';
import {type BarSettings, type Category, CF, type RuleData, type ValuePoint} from './model';

export const CFVO = {formula: 0, maximum: 1, minimum: 2, number: 3, percent: 4, percentile: 5, autoMin: 6, autoMax: 7} as const;

export const BAR_DIRECTION = {context: 0, leftToRight: 1, rightToLeft: 2} as const;
export const BAR_AXIS = {automatic: 0, middle: 1, none: 2} as const;
export const NO_ICONS = 20;

export const CATEGORIES: {id: Category; label: MessageDescriptor}[] = [
  {id: 'value', label: message('Cell value')},
  {id: 'top', label: message('Top or bottom')},
  {id: 'average', label: message('Average')},
  {id: 'text', label: message('Text')},
  {id: 'date', label: message('Date')},
  {id: 'blank', label: message('Blanks or errors')},
  {id: 'duplicate', label: message('Duplicates or unique')},
  {id: 'scale2', label: message('2-color scale')},
  {id: 'scale3', label: message('3-color scale')},
  {id: 'bar', label: message('Data bar')},
  {id: 'icons', label: message('Icon set')},
  {id: 'formula', label: message('Formula')},
];

export const TOP_RULES: {value: number; label: MessageDescriptor}[] = [
  {value: 0, label: message('Top')},
  {value: 1, label: message('Bottom')},
];

export const VALUE_TYPES: {value: number; label: MessageDescriptor}[] = [
  {value: CFVO.number, label: message('Number')},
  {value: CFVO.percent, label: message('Percent')},
  {value: CFVO.formula, label: message('Formula')},
  {value: CFVO.percentile, label: message('Percentile')},
];

export function categoryOf(rule: RuleData): Category {
  switch (rule.type) {
    case CF.cellIs:
      return 'value';
    case CF.top10:
      return 'top';
    case CF.aboveAverage:
      return 'average';
    case CF.containsText:
    case CF.notContainsText:
    case CF.beginsWith:
    case CF.endsWith:
      return 'text';
    case CF.timePeriod:
      return 'date';
    case CF.containsBlanks:
    case CF.notContainsBlanks:
    case CF.containsErrors:
    case CF.notContainsErrors:
      return 'blank';
    case CF.duplicateValues:
    case CF.uniqueValues:
      return 'duplicate';
    case CF.colorScale:
      return (rule.scale?.length ?? 3) === 2 ? 'scale2' : 'scale3';
    case CF.dataBar:
      return 'bar';
    case CF.iconSet:
      return 'icons';
    default:
      return 'formula';
  }
}

export function averageSubtype(rule: RuleData) {
  let subtype = rule.above ? 0 : 1;
  if (rule.equal) subtype += 2;
  else if (rule.stdDev) subtype += 2 + rule.stdDev * 2;
  return subtype;
}

export function averageFields(subtype: number) {
  return {above: subtype % 2 === 0, equal: subtype === 2 || subtype === 3, stdDev: subtype > 3 ? Math.floor(subtype / 2) - 1 : 0};
}

export function defaultScale(points: 2 | 3, colors: {low: string; mid: string; high: string}): ValuePoint[] {
  return points === 2
    ? [
        {type: CFVO.minimum, value: '', color: colors.low},
        {type: CFVO.maximum, value: '', color: colors.high},
      ]
    : [
        {type: CFVO.minimum, value: '', color: colors.low},
        {type: CFVO.percentile, value: '50', color: colors.mid},
        {type: CFVO.maximum, value: '', color: colors.high},
      ];
}

export function defaultBar(color: string, negative: string): BarSettings {
  return {
    min: {type: CFVO.autoMin, value: ''},
    max: {type: CFVO.autoMax, value: ''},
    gradient: false,
    color,
    negativeColor: negative,
    negativeSame: false,
    border: null,
    negativeBorder: null,
    negativeBorderSame: true,
    direction: BAR_DIRECTION.context,
    showValue: true,
    axis: BAR_AXIS.automatic,
    axisColor: '#000000',
  };
}

export function defaultValueFor(type: number, index: number, middle: boolean) {
  if (type === CFVO.number) return '0';
  if (type === CFVO.percent) return index === 0 ? '0' : middle ? '50' : '100';
  if (type === CFVO.percentile) return index === 0 ? '10' : middle ? '50' : '90';
  return '';
}

export const ERROR_MESSAGES: Record<string, MessageDescriptor> = {
  percentile: message('Enter a valid percentile between 0 and 100.'),
  percentage: message('Enter a valid percentage between 0 and 100.'),
  'cannot-add': message('This rule cannot be added here.'),
  'single-ref': message('Use a single cell reference here.'),
  'relative-ref': message('Relative references cannot be used here.'),
  'icons-overlap': message('The icon value ranges overlap.'),
  greater: message('Each point must be greater than the one before it.'),
  'top10-between': message('Enter a rank within the allowed range.'),
  formula: message('The formula contains an error.'),
  invalid: message('The value is not valid.'),
  empty: message('Enter a value.'),
};
