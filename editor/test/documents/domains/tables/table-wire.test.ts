import {describe, expect, it} from 'vitest';
import {
  BORDER_SIZES_PT,
  borderPx,
  cmToMm,
  colorToHex,
  hexToRgb,
  mmToCm,
  roundCm,
  TABLE_STYLE_GROUP_ORDER,
  tableStyleGroup,
} from '../../../../src/documents/domains/tables/table-wire';

describe('hexToRgb', () => {
  it('reads the channels of a hex colour', () => {
    expect(hexToRgb('#ff8000')).toEqual({R: 255, G: 128, B: 0});
  });

  it('expands a three-digit colour', () => {
    expect(hexToRgb('#f80')).toEqual({R: 255, G: 136, B: 0});
  });
});

describe('colorToHex', () => {
  it('writes the channels of an engine colour as hex', () => {
    expect(colorToHex({R: 255, G: 128, B: 0})).toBe('#ff8000');
  });

  it('reads missing channels as zero', () => {
    expect(colorToHex({R: 255})).toBe('#ff0000');
  });

  it('returns null for an automatic colour', () => {
    expect(colorToHex({Auto: true, R: 0, G: 0, B: 0})).toBeNull();
  });

  it('returns null without a colour', () => {
    expect(colorToHex(null)).toBeNull();
    expect(colorToHex(undefined)).toBeNull();
  });

  it('reads back what hexToRgb writes', () => {
    expect(colorToHex(hexToRgb('#12a4ef'))).toBe('#12a4ef');
  });
});

describe('borderPx', () => {
  it('draws each border size the menu offers at a distinct width', () => {
    expect(BORDER_SIZES_PT.map(borderPx)).toEqual([0, 0.5, 1, 2, 3, 4, 6, 8]);
  });

  it('rounds sizes between the offered ones up to the next width', () => {
    expect(borderPx(0.6)).toBe(1);
    expect(borderPx(1.2)).toBe(2);
    expect(borderPx(5)).toBe(8);
  });
});

describe('centimetre conversion', () => {
  it('rounds centimetres to two decimals', () => {
    expect(roundCm(2.346)).toBe(2.35);
    expect(roundCm(2.344)).toBe(2.34);
  });

  it('converts millimetres to rounded centimetres', () => {
    expect(mmToCm(25.4)).toBe(2.54);
    expect(mmToCm(12.345)).toBe(1.23);
  });

  it('keeps a missing length missing', () => {
    expect(mmToCm(null)).toBeNull();
    expect(mmToCm(undefined)).toBeNull();
  });

  it('converts centimetres to millimetres', () => {
    expect(cmToMm(2.5)).toBe(25);
  });
});

describe('tableStyleGroup', () => {
  it('groups every style that is not built in as custom', () => {
    expect(tableStyleGroup('Grid Table 1', 1)).toBe('custom');
  });

  it('groups the table grid style as plain', () => {
    expect(tableStyleGroup('Table Grid', 0)).toBe('plain');
  });

  it('groups lined and bordered styles together', () => {
    expect(tableStyleGroup('Lined - Accent 1', 0)).toBe('lined');
    expect(tableStyleGroup('Bordered & Lined - Accent 2', 0)).toBe('lined');
  });

  it('groups a style by the first word of its name', () => {
    expect(tableStyleGroup('Plain Table 3', 0)).toBe('plain');
    expect(tableStyleGroup('Grid Table 4 - Accent 5', 0)).toBe('grid');
    expect(tableStyleGroup('List Table 2', 0)).toBe('list');
  });

  it('groups any other built-in style as other', () => {
    expect(tableStyleGroup('Light Shading', 0)).toBe('other');
  });

  it('orders the groups with custom styles first and other styles last', () => {
    expect(TABLE_STYLE_GROUP_ORDER[0]).toBe('custom');
    expect(TABLE_STYLE_GROUP_ORDER[TABLE_STYLE_GROUP_ORDER.length - 1]).toBe('other');
  });
});
