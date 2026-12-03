import {describe, expect, it} from 'vitest';
import {formatLength, fromMM, toMM, TWIPS_PER_MM} from '../../../../src/documents/domains/layout/units';

describe('toMM', () => {
  it('converts centimetres', () => {
    expect(toMM(2.5, 'cm')).toBe(25);
  });

  it('converts inches', () => {
    expect(toMM(2, 'in')).toBe(50.8);
  });

  it('converts points at 72 to the inch', () => {
    expect(toMM(72, 'pt')).toBe(25.4);
  });
});

describe('fromMM', () => {
  it('converts to centimetres', () => {
    expect(fromMM(25, 'cm')).toBe(2.5);
  });

  it('converts to inches', () => {
    expect(fromMM(50.8, 'in')).toBe(2);
  });

  it('converts to points', () => {
    expect(fromMM(25.4, 'pt')).toBe(72);
  });

  it('rounds centimetres to four decimals', () => {
    expect(fromMM(1.23456, 'cm')).toBe(0.1235);
  });

  it('rounds inches and points to three decimals', () => {
    expect(fromMM(1, 'in')).toBe(0.039);
    expect(fromMM(1, 'pt')).toBe(2.835);
  });

  it('gives back the value toMM converted', () => {
    expect(fromMM(toMM(12.5, 'pt'), 'pt')).toBe(12.5);
    expect(fromMM(toMM(0.3, 'in'), 'in')).toBe(0.3);
    expect(fromMM(toMM(2.54, 'cm'), 'cm')).toBe(2.54);
  });
});

describe('formatLength', () => {
  it('writes a length in the unit with its suffix', () => {
    expect(formatLength(25.4, 'cm', 'cm')).toBe('2.54 cm');
  });

  it('keeps at most two decimals', () => {
    expect(formatLength(1, 'pt', 'pt')).toBe('2.83 pt');
  });

  it('drops trailing zeros', () => {
    expect(formatLength(20, 'cm', 'cm')).toBe('2 cm');
  });
});

describe('TWIPS_PER_MM', () => {
  it('fits 1440 twips in an inch', () => {
    expect(TWIPS_PER_MM * 25.4).toBeCloseTo(1440, 10);
  });
});
