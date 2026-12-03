import {describe, expect, it} from 'vitest';
import {CHIP_MARGIN, chipSpot, readChipAnchor} from '../../../../src/documents/domains/layout/chip-place';

const view = {left: 0, top: 0, right: 1400, bottom: 860};
const host = {left: 20, top: 100, right: 1420, bottom: 960};
const anchor = {kind: 'header', page: 0, left: 300, right: 1100, y: 120, view, time: 1000, scroll: 400, first: true, even: false, section: 1, repeated: false, locked: false};

describe('header and footer chip anchor', () => {
  it('reads a complete anchor', () => {
    expect(readChipAnchor(anchor)).toEqual(anchor);
  });

  it('reads an anchor without scroll or flags', () => {
    const {scroll, first, even, repeated, locked, ...rest} = anchor;
    void [scroll, first, even, repeated, locked];
    expect(readChipAnchor(rest)).toEqual({...rest, scroll: null, first: false, even: false, repeated: false, locked: false});
  });

  it('refuses an anchor with a missing or malformed field', () => {
    const broken = [
      null,
      undefined,
      'header',
      {},
      {...anchor, kind: 'body'},
      {...anchor, kind: undefined},
      {...anchor, page: '0'},
      {...anchor, y: Number.NaN},
      {...anchor, right: undefined},
      {...anchor, view: {left: 0, top: 0, right: 1400}},
      {...anchor, view: null},
      {...anchor, time: undefined},
      {...anchor, section: null},
    ];
    for (const value of broken) expect(readChipAnchor(value)).toBeNull();
  });
});

describe('header and footer chip placement', () => {
  const header = readChipAnchor(anchor)!;
  const footer = readChipAnchor({...anchor, kind: 'footer', y: 700})!;

  it('hangs the header chip from its line at the right edge of the page', () => {
    expect(chipSpot(header, host, 120, 24, null)).toEqual({x: 20 + 1100 - 120, y: 100 + 120});
  });

  it('sets the footer chip on top of its line', () => {
    expect(chipSpot(footer, host, 120, 24, null)).toEqual({x: 20 + 1100 - 120, y: 100 + 700 - 24});
  });

  it('follows the scroll from the anchor', () => {
    expect(chipSpot(header, host, 120, 24, 450)?.y).toBe(100 + 120 - 50);
  });

  it('hides when the line leaves the view', () => {
    expect(chipSpot(header, host, 120, 24, 400 + 200)).toBeNull();
    expect(chipSpot(footer, host, 120, 24, 400 - 300)).toBeNull();
  });

  it('keeps inside the view when the page is wider than it', () => {
    const wide = readChipAnchor({...anchor, right: 3000})!;
    expect(chipSpot(wide, host, 120, 24, null)?.x).toBe(20 + 1400 - CHIP_MARGIN - 120);
  });
});
