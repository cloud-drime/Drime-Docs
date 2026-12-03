import {describe, expect, it} from 'vitest';
import {hexToRgb, MARGIN_ERRORS, marginsMatch, pageSizeError, rgbToHex, type SectionProps, sizeMatches} from '../../../../src/documents/domains/layout/page-setup';

const A4: SectionProps = {
  W: 210,
  H: 297,
  Orientation: 0,
  LeftMargin: 25.4,
  TopMargin: 25.4,
  RightMargin: 25.4,
  BottomMargin: 25.4,
  Gutter: 0,
  GutterAtTop: false,
  MirrorMargins: false,
};

describe('hexToRgb', () => {
  it('reads the channels of a hex colour', () => {
    expect(hexToRgb('#ff8000')).toEqual([255, 128, 0]);
  });

  it('expands a three-digit colour', () => {
    expect(hexToRgb('f80')).toEqual([255, 136, 0]);
  });
});

describe('rgbToHex', () => {
  it('writes the channels as a hex colour', () => {
    expect(rgbToHex([255, 128, 0])).toBe('#ff8000');
  });

  it('pads channels below sixteen', () => {
    expect(rgbToHex([0, 10, 15])).toBe('#000a0f');
  });

  it('reads back what hexToRgb writes', () => {
    expect(rgbToHex(hexToRgb('#12a4ef'))).toBe('#12a4ef');
  });
});

describe('sizeMatches', () => {
  it('matches a page of the same size', () => {
    expect(sizeMatches(210, 297, [210, 297])).toBe(true);
  });

  it('matches a page turned to landscape', () => {
    expect(sizeMatches(297, 210, [210, 297])).toBe(true);
  });

  it('tolerates differences below a tenth of a millimetre', () => {
    expect(sizeMatches(210.09, 296.91, [210, 297])).toBe(true);
    expect(sizeMatches(210.2, 297, [210, 297])).toBe(false);
  });

  it('does not match without both dimensions', () => {
    expect(sizeMatches(undefined, 297, [210, 297])).toBe(false);
    expect(sizeMatches(210, undefined, [210, 297])).toBe(false);
  });
});

describe('marginsMatch', () => {
  it('compares margins in top, left, bottom, right order', () => {
    const section = {TopMargin: 10, LeftMargin: 20, BottomMargin: 30, RightMargin: 40};
    expect(marginsMatch(section, [10, 20, 30, 40])).toBe(true);
    expect(marginsMatch(section, [20, 10, 30, 40])).toBe(false);
  });

  it('tolerates differences below a tenth of a millimetre', () => {
    expect(marginsMatch(A4, [25.45, 25.35, 25.4, 25.4])).toBe(true);
    expect(marginsMatch(A4, [25.6, 25.4, 25.4, 25.4])).toBe(false);
  });

  it('does not match without a section', () => {
    expect(marginsMatch(null, [25.4, 25.4, 25.4, 25.4])).toBe(false);
  });
});

describe('pageSizeError', () => {
  it('accepts the margins of the current section', () => {
    expect(pageSizeError(A4)).toBeNull();
  });

  it('rejects side margins that leave less than 12.7 mm of text width', () => {
    expect(pageSizeError(A4, 210, 297, 100, 97.2)).toBeNull();
    expect(pageSizeError(A4, 210, 297, 100, 97.4)).toBe(MARGIN_ERRORS.width);
  });

  it('rejects top and bottom margins that leave less than 2.6 mm of text height', () => {
    expect(pageSizeError(A4, 210, 297, 25.4, 25.4, 150, 144.3)).toBeNull();
    expect(pageSizeError(A4, 210, 297, 25.4, 25.4, 150, 144.5)).toBe(MARGIN_ERRORS.height);
  });

  it('counts a side gutter against the text width', () => {
    expect(pageSizeError(A4, 210, 297, 90, 97.4)).toBeNull();
    expect(pageSizeError({...A4, Gutter: 10}, 210, 297, 90, 97.4)).toBe(MARGIN_ERRORS.width);
  });

  it('counts a top gutter against the text height only', () => {
    const section = {...A4, Gutter: 10, GutterAtTop: true};
    expect(pageSizeError(section, 210, 297, 90, 97.4)).toBeNull();
    expect(pageSizeError(section, 210, 297, 25.4, 25.4, 140, 144.5)).toBe(MARGIN_ERRORS.height);
  });

  it('checks a new page size against the margins', () => {
    expect(pageSizeError(A4, 60, 297)).toBe(MARGIN_ERRORS.width);
  });
});
