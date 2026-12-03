import {message, type MessageDescriptor} from '../../../../i18n';

export const EQUATION_GROUPS: {main: number; name: string; label: MessageDescriptor}[] = [
  {main: 0x00, name: 'symbols', label: message('Symbols')},
  {main: 0x01, name: 'fraction', label: message('Fraction')},
  {main: 0x02, name: 'script', label: message('Script')},
  {main: 0x03, name: 'radical', label: message('Radical')},
  {main: 0x04, name: 'integral', label: message('Integral')},
  {main: 0x05, name: 'large-operator', label: message('Large operator')},
  {main: 0x06, name: 'bracket', label: message('Bracket')},
  {main: 0x07, name: 'function', label: message('Function')},
  {main: 0x08, name: 'accent', label: message('Accent')},
  {main: 0x09, name: 'limit-log', label: message('Limit and logarithm')},
  {main: 0x0a, name: 'operator', label: message('Operator')},
  {main: 0x0b, name: 'matrix', label: message('Matrix')},
];
