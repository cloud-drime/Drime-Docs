import {describe, expect, it} from 'vitest';
import {isLightColor, PALETTE_COLUMNS, PALETTE_ROWS, SWATCHES, toHex} from '../../../src/shell/color/palettes';

const NAMED_HIGHLIGHTS = [
  '#000000', '#0000ff', '#00ffff', '#00008b', '#008b8b', '#a9a9a9', '#006400', '#800080',
  '#8b0000', '#808000', '#00ff00', '#d3d3d3', '#ff00ff', '#ff0000', '#ffffff', '#ffff00',
];

describe('palette', () => {
  it('has at least seven rows of seven columns', () => {
    expect(PALETTE_COLUMNS).toBe(7);
    expect(PALETTE_ROWS.length).toBeGreaterThanOrEqual(7);
    for (const row of PALETTE_ROWS) expect(row).toHaveLength(PALETTE_COLUMNS);
  });

  it('lists the rows in order, with no colour twice', () => {
    expect(SWATCHES).toEqual(PALETTE_ROWS.flat());
    expect(new Set(SWATCHES).size).toBe(SWATCHES.length);
  });

  it('offers the sixteen highlight colours a document can name', () => {
    for (const color of NAMED_HIGHLIGHTS) expect(SWATCHES).toContain(color);
  });
});

describe('toHex', () => {
  it('lowercases a six-digit colour', () => {
    expect(toHex('#FFAA00')).toBe('#ffaa00');
  });

  it('accepts a colour without the hash', () => {
    expect(toHex('ffaa00')).toBe('#ffaa00');
  });

  it('expands a three-digit colour', () => {
    expect(toHex('#F0a')).toBe('#ff00aa');
  });

  it('drops the alpha of an eight-digit colour', () => {
    expect(toHex('#ff000080')).toBe('#ff0000');
  });

  it('ignores surrounding whitespace', () => {
    expect(toHex('  #abc ')).toBe('#aabbcc');
  });

  it('rejects text that is not a hex colour', () => {
    for (const value of ['red', '#ggg', '#ff00', '#12345', '#1234567', '##ffffff', 'rgb(0, 0, 0)']) expect(toHex(value)).toBeNull();
  });

  it('returns null for an empty value', () => {
    expect(toHex('')).toBeNull();
    expect(toHex(null)).toBeNull();
    expect(toHex(undefined)).toBeNull();
  });

  it('leaves every palette swatch as it is', () => {
    for (const swatch of SWATCHES) expect(toHex(swatch)).toBe(swatch);
  });
});

describe('isLightColor', () => {
  it('finds white light and black dark', () => {
    expect(isLightColor('#ffffff')).toBe(true);
    expect(isLightColor('#000000')).toBe(false);
  });

  it('calls a colour light only when its luma is above 190', () => {
    expect(isLightColor('#bebebe')).toBe(false);
    expect(isLightColor('#bfbfbf')).toBe(true);
  });

  it('weighs green above red and blue', () => {
    expect(isLightColor('#ffff00')).toBe(true);
    expect(isLightColor('#00ffff')).toBe(false);
    expect(isLightColor('#ff00ff')).toBe(false);
  });

  it('accepts any colour toHex reads', () => {
    expect(isLightColor('FFF')).toBe(true);
    expect(isLightColor('#ffffff00')).toBe(true);
  });

  it('treats text that is not a colour as dark', () => {
    expect(isLightColor('white')).toBe(false);
  });
});
