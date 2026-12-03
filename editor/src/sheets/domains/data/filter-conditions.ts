import {message, type MessageDescriptor} from '../../../i18n';

export interface Condition {
  operator: number;
  value: string;
}

export const TYPES = {color: 0, custom: 1, dynamic: 2, top10: 3, values: 4, none: 5};

export const OP = {equals: 1, greater: 2, greaterOrEqual: 3, less: 4, lessOrEqual: 5, notEqual: 6, begins: 7, notBegins: 8, ends: 9, notEnds: 10, contains: 11, notContains: 12};

export const NUMBER_OPS: [number, MessageDescriptor][] = [
  [OP.equals, message('Is equal to')],
  [OP.notEqual, message('Is not equal to')],
  [OP.greater, message('Is greater than')],
  [OP.greaterOrEqual, message('Is greater than or equal to')],
  [OP.less, message('Is less than')],
  [OP.lessOrEqual, message('Is less than or equal to')],
];

export const TEXT_OPS: [number, MessageDescriptor][] = [
  [OP.equals, message('Is equal to')],
  [OP.notEqual, message('Is not equal to')],
  [OP.begins, message('Begins with')],
  [OP.notBegins, message('Does not begin with')],
  [OP.ends, message('Ends with')],
  [OP.notEnds, message('Does not end with')],
  [OP.contains, message('Contains')],
  [OP.notContains, message('Does not contain')],
  [OP.greater, message('Is greater than')],
  [OP.greaterOrEqual, message('Is greater than or equal to')],
  [OP.less, message('Is less than')],
  [OP.lessOrEqual, message('Is less than or equal to')],
];

export const DATE_OPS: [number, MessageDescriptor][] = [
  [OP.equals, message('Is on')],
  [OP.notEqual, message('Is not on')],
  [OP.less, message('Is before')],
  [OP.lessOrEqual, message('Is on or before')],
  [OP.greater, message('Is after')],
  [OP.greaterOrEqual, message('Is on or after')],
];

export const MONTHS: MessageDescriptor[] = [
  message('January'),
  message('February'),
  message('March'),
  message('April'),
  message('May'),
  message('June'),
  message('July'),
  message('August'),
  message('September'),
  message('October'),
  message('November'),
  message('December'),
];
