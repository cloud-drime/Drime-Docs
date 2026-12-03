import {describe, expect, it} from 'vitest';
import {
  ARGUMENT_TYPE,
  argumentDescription,
  argumentModel,
  argumentName,
  argumentTypeAt,
  type ArgumentTypes,
  flatTypes,
  hintArguments,
} from '../../../../src/sheets/domains/formula/signature';

const {number, text, reference, any, logical} = ARGUMENT_TYPE;

const fallback = (index: number | null) => (index === null ? 'value' : `value${index}`);

const MID_TYPES: ArgumentTypes = [text, number, number];
const SUM_TYPES: ArgumentTypes = [number, [number]];
const SUMIFS_TYPES: ArgumentTypes = [reference, reference, any, [reference, any]];

const mid = argumentModel('(text, start_num, num_chars)', ',', MID_TYPES, 3, 3, ['The text', 'The first position', 'The length']);
const ifModel = argumentModel('(logical_test, [value_if_true], [value_if_false])', ',', [logical, any, any], 1, 3);
const sum = argumentModel('(number1, [number2], ...)', ',', SUM_TYPES, 1, 255, ['The first number', 'More numbers']);
const sumifs = argumentModel('(sum_range, criteria_range1, criteria1, [criteria_range2, criteria2], ...)', ',', SUMIFS_TYPES, 3, 255, [
  'The cells to add',
  'The first range',
  'The first criteria',
  'Another range',
  'Another criteria',
]);

const nameList = (model: typeof sum, count: number, brackets = false) => Array.from({length: count}, (_, index) => argumentName(model, index, fallback, brackets));

describe('argumentModel', () => {
  it('reads the argument names between the parentheses', () => {
    expect(mid.names).toEqual(['text', 'start_num', 'num_chars']);
  });

  it('strips the brackets around optional arguments', () => {
    expect(ifModel.names).toEqual(['logical_test', 'value_if_true', 'value_if_false']);
  });

  it('splits the names on the separator it is given', () => {
    expect(argumentModel('(text; start_num)', ';', [text, number], 2, 2).names).toEqual(['text', 'start_num']);
  });

  it('reads no names from empty parentheses', () => {
    expect(argumentModel('()', ',', [], 0, 0).names).toEqual([]);
  });

  it('has no repeated group when no type is a group', () => {
    expect(mid.repeated).toBeNull();
  });
});

describe('argumentName', () => {
  it('names a fixed argument by its position', () => {
    expect(nameList(mid, 3)).toEqual(['text', 'start_num', 'num_chars']);
  });

  it('numbers the repetitions of a repeated argument', () => {
    expect(nameList(sum, 4)).toEqual(['number1', 'number2', 'number3', 'number4']);
  });

  it('numbers the arguments of a repeated group together', () => {
    expect(nameList(sumifs, 7)).toEqual(['sum_range', 'criteria_range1', 'criteria1', 'criteria_range2', 'criteria2', 'criteria_range3', 'criteria3']);
  });

  it('brackets the optional arguments', () => {
    expect(nameList(ifModel, 3, true)).toEqual(['logical_test', '[value_if_true]', '[value_if_false]']);
    expect(nameList(sum, 3, true)).toEqual(['number1', '[number2]', '[number3]']);
  });

  it('brackets an optional repeated group as a whole', () => {
    expect(nameList(sumifs, 7, true).slice(2)).toEqual(['criteria1', '[criteria_range2', 'criteria2]', '[criteria_range3', 'criteria3]']);
  });

  it('falls back for an argument without a name', () => {
    expect(argumentName(argumentModel('()', ',', [any], 1, 1), 0, fallback)).toBe('value');
  });

  it('numbers the fallback when the function takes several arguments', () => {
    expect(argumentName(argumentModel('()', ',', [any, any], 2, 2), 1, fallback)).toBe('value2');
    expect(argumentName(mid, 3, fallback)).toBe('value4');
  });
});

describe('argumentDescription', () => {
  it('describes a fixed argument by its position', () => {
    expect(argumentDescription(mid, 1)).toBe('The first position');
  });

  it('returns nothing past the last description', () => {
    expect(argumentDescription(mid, 3)).toBe('');
  });

  it('repeats the description of a repeated argument', () => {
    expect([0, 1, 5].map(index => argumentDescription(sum, index))).toEqual(['The first number', 'More numbers', 'More numbers']);
  });

  it('cycles through the descriptions of a repeated group', () => {
    expect([2, 3, 4, 5, 6].map(index => argumentDescription(sumifs, index))).toEqual([
      'The first criteria',
      'Another range',
      'Another criteria',
      'Another range',
      'Another criteria',
    ]);
  });
});

describe('flatTypes', () => {
  it('spreads a repeated group in place', () => {
    expect(flatTypes([text, [number, logical]])).toEqual([text, number, logical]);
  });
});

describe('argumentTypeAt', () => {
  it('reads the type of a fixed argument', () => {
    expect(argumentTypeAt(MID_TYPES, 1)).toBe(number);
  });

  it('cycles through the types of the repeated group', () => {
    expect([2, 3, 4, 5, 6].map(index => argumentTypeAt(SUMIFS_TYPES, index))).toEqual([any, reference, any, reference, any]);
  });

  it('accepts any type past the end of a fixed signature', () => {
    expect(argumentTypeAt(MID_TYPES, 3)).toBe(any);
  });
});

describe('hintArguments', () => {
  it('labels every argument of a fixed signature', () => {
    expect(hintArguments(mid, MID_TYPES, 0, fallback)).toEqual({labels: ['text', 'start_num', 'num_chars'], more: false});
  });

  it('labels one repetition and says that more can follow', () => {
    expect(hintArguments(sum, SUM_TYPES, 0, fallback)).toEqual({labels: ['number1', '[number2]'], more: true});
  });

  it('adds repetitions until one more argument than those typed has a label', () => {
    expect(hintArguments(sum, SUM_TYPES, 3, fallback).labels).toEqual(['number1', '[number2]', '[number3]', '[number4]']);
  });

  it('adds whole repetitions of a repeated group', () => {
    expect(hintArguments(sumifs, SUMIFS_TYPES, 5, fallback).labels.slice(3)).toEqual(['[criteria_range2', 'criteria2]', '[criteria_range3', 'criteria3]']);
  });
});
