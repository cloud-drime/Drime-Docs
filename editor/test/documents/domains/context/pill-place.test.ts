import {describe, expect, it} from 'vitest';
import {placePill, readAnchor, readMotion, Rect, scrollAt} from '../../../../src/documents/domains/context/pill-place';

const rect = {left: 10, top: 20, right: 110, bottom: 220};
const view = {left: 0, top: 0, right: 800, bottom: 600};
const anchor = {box: rect, reach: rect, view, time: 1000, scroll: 300};
const glide = {time: 1000, position: 300, direct: false, glide: {velocity: 900, target: 400, omega: 20}, max: 5000, step: 50, rest: 20};
const direct = {time: 1000, position: 320, direct: true, glide: null, max: 5000, step: 50, rest: 20};

describe('floating pill payloads', () => {
  it('reads a complete anchor', () => {
    expect(readAnchor(anchor)).toEqual(anchor);
  });

  it('reads an anchor from an engine that sends a velocity and no scroll', () => {
    expect(readAnchor({box: rect, reach: rect, view, time: 1000, velocity: {x: 0, y: 0}})).toEqual({box: rect, reach: rect, view, time: 1000, scroll: null});
  });

  it('keeps only the coordinates of a rectangle', () => {
    expect(readAnchor({...anchor, box: {...rect, collapsed: false}})?.box).toEqual(rect);
  });

  it('refuses an anchor with a missing or malformed field', () => {
    const broken = [
      null,
      undefined,
      'anchor',
      42,
      {},
      {...anchor, box: undefined},
      {...anchor, box: null},
      {...anchor, view: {left: 0, top: 0, right: 800}},
      {...anchor, reach: {...rect, top: Number.NaN}},
      {...anchor, reach: {...rect, left: '10'}},
      {...anchor, time: '1000'},
      {...anchor, time: undefined},
    ];
    for (const value of broken) expect(readAnchor(value)).toBeNull();
  });

  it('reads glide, direct and engine-driven motions', () => {
    expect(readMotion(glide)).toEqual(glide);
    expect(readMotion(direct)).toEqual(direct);
    expect(readMotion({...direct, position: null, direct: undefined})).toEqual({...direct, position: null, direct: false});
  });

  it('refuses a motion with a missing or malformed field', () => {
    const broken = [
      null,
      undefined,
      [],
      {},
      {...glide, time: undefined},
      {...glide, position: '300'},
      {...glide, position: undefined},
      {...glide, glide: undefined},
      {...glide, glide: 'fast'},
      {...glide, glide: {velocity: 900, target: 400}},
      {...glide, glide: {velocity: 900, target: 400, omega: Number.POSITIVE_INFINITY}},
      {...glide, max: undefined},
      {...glide, step: null},
      {...glide, rest: '20'},
    ];
    for (const value of broken) expect(readMotion(value)).toBeNull();
  });

  it('turns a read motion into a scroll position inside the document', () => {
    const motion = readMotion(glide);
    expect(motion).not.toBeNull();
    for (const time of [900, 1000, 1016, 1100, 5000]) {
      const scroll = scrollAt(motion!, time, null, 0);
      expect(Number.isFinite(scroll)).toBe(true);
      expect(scroll).toBeGreaterThanOrEqual(0);
      expect(scroll).toBeLessThanOrEqual(glide.max);
    }
    expect(scrollAt(motion!, 5000, null, 0)).toBe(400);
  });
});

describe('floating pill placement', () => {
  const area = {left: 0, top: 100, right: 1000, bottom: 900};
  const place = (box: Rect, cover?: boolean) => placePill({area, box, reach: box, width: 260, height: 42, gap: 10, margin: 8}, null, cover);
  const clear = (spot: {y: number} | null, box: Rect) => !!spot && (spot.y + 42 <= box.top - 10 || spot.y >= box.bottom + 10);

  it('sits above the selection when there is room', () => {
    const box = {left: 100, top: 400, right: 600, bottom: 430};
    expect(place(box, false)).toMatchObject({mode: 'above', y: 348});
  });

  it('goes below the last line when the top of the view leaves no room', () => {
    const box = {left: 100, top: 120, right: 600, bottom: 300};
    const spot = place(box, false);
    expect(spot?.mode).toBe('below');
    expect(clear(spot, box)).toBe(true);
  });

  it('goes below a selection whose first lines are scrolled out of view', () => {
    const box = {left: 100, top: -200, right: 600, bottom: 300};
    const spot = place(box, false);
    expect(spot?.mode).toBe('below');
    expect(clear(spot, box)).toBe(true);
  });

  it('never covers a text selection that fills the view', () => {
    expect(place({left: 100, top: 130, right: 600, bottom: 870}, false)).toBeNull();
    expect(place({left: 100, top: -400, right: 600, bottom: 1400}, false)).toBeNull();
  });

  it('may still sit inside a large picture', () => {
    expect(place({left: 100, top: 130, right: 600, bottom: 870})?.mode).toBe('inside');
  });
});
