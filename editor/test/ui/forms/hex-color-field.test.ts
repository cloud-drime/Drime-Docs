import {describe, expect, it} from 'vitest';
import {parseHexColor} from '../../../src/ui/forms/hex-color-field';

describe('parseHexColor', () => {
  it('reads a six-digit colour in lowercase', () => {
    expect(parseHexColor('#AABBCC')).toBe('#aabbcc');
  });

  it('reads a colour typed without the hash', () => {
    expect(parseHexColor('aabbcc')).toBe('#aabbcc');
  });

  it('expands a three-digit colour', () => {
    expect(parseHexColor('#AbC')).toBe('#aabbcc');
  });

  it('ignores surrounding whitespace', () => {
    expect(parseHexColor(' 0f0 ')).toBe('#00ff00');
  });

  it('rejects a colour with an alpha channel', () => {
    expect(parseHexColor('#aabbccdd')).toBeNull();
  });

  it('rejects partial and invalid input', () => {
    for (const text of ['', '#', 'ab', '#abcd', '#abcde', 'xyz', '#12 34 56']) expect(parseHexColor(text)).toBeNull();
  });
});
