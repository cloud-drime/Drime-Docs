import {describe, expect, it} from 'vitest';
import {toHex, toRgb} from '../../../../src/documents/domains/references/asc';

describe('toHex', () => {
  it('writes the channels as a hex colour', () => {
    expect(toHex([255, 170, 0])).toBe('#ffaa00');
  });

  it('pads channels below sixteen', () => {
    expect(toHex([1, 2, 15])).toBe('#01020f');
  });

  it('clamps channels to the 0 to 255 range', () => {
    expect(toHex([300, -20, 128])).toBe('#ff0080');
  });

  it('returns null without a colour', () => {
    expect(toHex(null)).toBeNull();
    expect(toHex(undefined)).toBeNull();
  });
});

describe('toRgb', () => {
  it('reads the channels of a hex colour', () => {
    expect(toRgb('#ffaa00')).toEqual([255, 170, 0]);
  });

  it('reads a colour without the hash', () => {
    expect(toRgb('01020f')).toEqual([1, 2, 15]);
  });

  it('expands a three-digit colour', () => {
    expect(toRgb('#fa0')).toEqual([255, 170, 0]);
  });

  it('reads back what toHex writes', () => {
    expect(toRgb(toHex([18, 52, 86])!)).toEqual([18, 52, 86]);
  });
});
