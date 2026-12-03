import {describe, expect, it} from 'vitest';
import {columnCount, columnLetter, columnsText, parseSelection, rowCount, rowsText} from '../../../../src/sheets/domains/cells/selection';

const LAST_ROW = 1048575;
const LAST_COLUMN = 16383;

describe('columnLetter', () => {
  it('names the first 26 columns with one letter', () => {
    expect(columnLetter(0)).toBe('A');
    expect(columnLetter(25)).toBe('Z');
  });

  it('continues with two letters after Z', () => {
    expect(columnLetter(26)).toBe('AA');
    expect(columnLetter(51)).toBe('AZ');
    expect(columnLetter(52)).toBe('BA');
    expect(columnLetter(701)).toBe('ZZ');
  });

  it('continues with three letters after ZZ', () => {
    expect(columnLetter(702)).toBe('AAA');
  });

  it('names the last column of a sheet', () => {
    expect(columnLetter(LAST_COLUMN)).toBe('XFD');
  });
});

describe('parseSelection', () => {
  it('reads a single cell', () => {
    expect(parseSelection('C7')).toEqual({c1: 2, c2: 2, r1: 6, r2: 6});
  });

  it('reads a range', () => {
    expect(parseSelection('B2:D5')).toEqual({c1: 1, c2: 3, r1: 1, r2: 4});
  });

  it('ignores absolute markers', () => {
    expect(parseSelection('$B$2:$D$5')).toEqual({c1: 1, c2: 3, r1: 1, r2: 4});
  });

  it('ignores the sheet name', () => {
    expect(parseSelection('Sheet1!B2:D5')).toEqual({c1: 1, c2: 3, r1: 1, r2: 4});
    expect(parseSelection("'Q1 results!'!A1")).toEqual({c1: 0, c2: 0, r1: 0, r2: 0});
  });

  it('reads lowercase references', () => {
    expect(parseSelection('b2:d5')).toEqual({c1: 1, c2: 3, r1: 1, r2: 4});
  });

  it('reads whole columns as every row', () => {
    expect(parseSelection('C:E')).toEqual({c1: 2, c2: 4, r1: 0, r2: LAST_ROW});
  });

  it('reads whole rows as every column', () => {
    expect(parseSelection('3:5')).toEqual({c1: 0, c2: LAST_COLUMN, r1: 2, r2: 4});
  });

  it('reads the last cell of a sheet', () => {
    expect(parseSelection('XFD1048576')).toEqual({c1: LAST_COLUMN, c2: LAST_COLUMN, r1: LAST_ROW, r2: LAST_ROW});
  });

  it('returns null for text that is not a reference', () => {
    for (const name of ['', 'A1B2', 'two words', '$', 'A1:#', '1A']) expect(parseSelection(name)).toBeNull();
  });
});

describe('selection size', () => {
  it('counts rows and columns inclusively', () => {
    const bounds = parseSelection('B2:D5')!;
    expect(rowCount(bounds)).toBe(4);
    expect(columnCount(bounds)).toBe(3);
  });

  it('counts one row and one column for a single cell', () => {
    const bounds = parseSelection('C7')!;
    expect(rowCount(bounds)).toBe(1);
    expect(columnCount(bounds)).toBe(1);
  });

  it('counts every row of a whole column', () => {
    expect(rowCount(parseSelection('A:A')!)).toBe(LAST_ROW + 1);
  });
});

describe('rowsText', () => {
  it('names a single row by its number', () => {
    expect(rowsText(parseSelection('C7')!)).toBe('7');
  });

  it('names a range of rows from first to last', () => {
    expect(rowsText(parseSelection('B2:D5')!)).toBe('2–5');
  });
});

describe('columnsText', () => {
  it('names a single column by its letter', () => {
    expect(columnsText(parseSelection('C7')!)).toBe('C');
  });

  it('names a range of columns from first to last', () => {
    expect(columnsText(parseSelection('B2:AA5')!)).toBe('B–AA');
  });
});
