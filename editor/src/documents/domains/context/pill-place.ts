export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export type PillMode = 'above' | 'below' | 'inside';

interface PillInput {
  area: Rect;
  box: Rect;
  reach: Rect;
  width: number;
  height: number;
  gap: number;
  margin: number;
}

function pillOptions({area, box, reach, width, height, gap, margin}: PillInput, cover: boolean): {x: number; y: Partial<Record<PillMode, number>>} | null {
  const minX = area.left + margin;
  const maxX = area.right - width - margin;
  const minY = area.top + margin;
  const maxY = area.bottom - height - margin;
  if (maxX < minX || maxY < minY) return null;
  if (box.bottom < area.top || box.top > area.bottom || box.right < area.left || box.left > area.right) return null;
  const y: Partial<Record<PillMode, number>> = {};
  const above = reach.top - gap - height;
  if (above >= minY) y.above = Math.min(above, maxY);
  const below = reach.bottom + gap;
  if (below <= maxY) y.below = below;
  const inset = reach.bottom - box.bottom + gap;
  const inside = Math.max(minY, box.top + inset);
  if (cover && inside <= maxY && inside + height + inset <= box.bottom) y.inside = inside;
  return {x: Math.min(maxX, Math.max(minX, (box.left + box.right - width) / 2)), y};
}

export function placeBelow({area, box, reach, width, height, gap, margin}: PillInput): {x: number; y: number; mode: PillMode} | null {
  const minX = area.left + margin;
  const maxX = area.right - width - margin;
  const minY = area.top + margin;
  const maxY = area.bottom - height - margin;
  if (maxX < minX || maxY < minY) return null;
  if (box.bottom < area.top || box.top > area.bottom || box.right < area.left || box.left > area.right) return null;
  const x = Math.min(maxX, Math.max(minX, box.left));
  const below = reach.bottom + gap;
  if (below <= maxY) return {x, y: below, mode: 'below'};
  return {x, y: Math.min(maxY, Math.max(minY, box.bottom - gap - height)), mode: 'inside'};
}

export function placePill(input: PillInput, previous: PillMode | null, cover = true): {x: number; y: number; mode: PillMode} | null {
  const options = pillOptions(input, cover);
  if (!options) return null;
  const {x, y} = options;
  const mode: PillMode | undefined =
    y.above !== undefined
      ? 'above'
      : previous && previous !== 'above' && y[previous] !== undefined
        ? previous
        : y.below !== undefined && input.box.top >= input.area.top
          ? 'below'
          : y.inside !== undefined
            ? 'inside'
            : y.below !== undefined
              ? 'below'
              : undefined;
  return mode ? {x, y: y[mode]!, mode} : null;
}

const MAX_MISSED = 2;
const DIRECT_LIFETIME = 100;

export interface ScrollMotion {
  time: number;
  position: number | null;
  direct: boolean;
  glide: {velocity: number; target: number; omega: number} | null;
  max: number;
  step: number;
  rest: number;
}

export function scrollAt(motion: ScrollMotion, time: number, prior: ScrollMotion | null, missed: number): number | null {
  if (motion.position === null) return null;
  let position = motion.position;
  if (missed > 0 && motion.direct && prior?.direct && prior.position !== null && motion.time - prior.time < motion.step) {
    position += (motion.position - prior.position) * Math.min(MAX_MISSED, missed);
  }
  if (motion.glide) {
    const {velocity, target, omega} = motion.glide;
    const step = Math.max(0, time - motion.time) / 1000;
    const offset = position - target;
    const decay = Math.exp(-omega * step);
    const carry = velocity + omega * offset;
    position = target + (offset + carry * step) * decay;
    const speed = (velocity - omega * carry * step) * decay;
    if (Math.abs(target - position) < 0.5 && Math.abs(speed) < motion.rest) position = target;
  }
  return Math.max(0, Math.min(Math.round(position), motion.max));
}

export function liveScroll(motion: ScrollMotion | null, prior: ScrollMotion | null, anchorTime: number, now: number, frames: number[]): number | null {
  if (!motion || !(motion.glide || motion.time >= anchorTime || (motion.direct && anchorTime - motion.time < DIRECT_LIFETIME))) return null;
  const missed = frames.filter(at => at > motion.time + 0.5 && at < now - 0.5).length;
  return scrollAt(motion, now, prior, missed);
}

export function keepsMoving(motion: ScrollMotion | null, prior: ScrollMotion | null): boolean {
  return !!motion && (!!motion.glide || (motion.direct && !!prior?.direct && prior.position !== motion.position));
}

export interface PillAnchor {
  box: Rect;
  reach: Rect;
  view: Rect;
  time: number;
  scroll: number | null;
}

type Fields = Record<string, unknown>;

const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const fields = (value: unknown): Fields | null => (value && typeof value === 'object' ? (value as Fields) : null);

function readRect(value: unknown): Rect | null {
  const raw = fields(value);
  if (!raw || !finite(raw.left) || !finite(raw.top) || !finite(raw.right) || !finite(raw.bottom)) return null;
  return {left: raw.left, top: raw.top, right: raw.right, bottom: raw.bottom};
}

export function readAnchor(value: unknown): PillAnchor | null {
  const raw = fields(value);
  const box = readRect(raw?.box);
  const reach = readRect(raw?.reach);
  const view = readRect(raw?.view);
  if (!raw || !box || !reach || !view || !finite(raw.time)) return null;
  return {box, reach, view, time: raw.time, scroll: finite(raw.scroll) ? raw.scroll : null};
}

function readGlide(value: unknown): ScrollMotion['glide'] | undefined {
  if (value === null) return null;
  const raw = fields(value);
  if (!raw || !finite(raw.velocity) || !finite(raw.target) || !finite(raw.omega)) return undefined;
  return {velocity: raw.velocity, target: raw.target, omega: raw.omega};
}

function readPosition(value: unknown): number | null | undefined {
  if (value === null) return null;
  return finite(value) ? value : undefined;
}

export function readMotion(value: unknown): ScrollMotion | null {
  const raw = fields(value);
  if (!raw || !finite(raw.time) || !finite(raw.max) || !finite(raw.step) || !finite(raw.rest)) return null;
  const position = readPosition(raw.position);
  const glide = readGlide(raw.glide);
  if (position === undefined || glide === undefined) return null;
  return {time: raw.time, position, direct: raw.direct === true, glide, max: raw.max, step: raw.step, rest: raw.rest};
}
