import type {Rect} from '../context/pill-place';

export type ChipKind = 'header' | 'footer';

export interface HeaderFooterAnchor {
  kind: ChipKind;
  page: number;
  left: number;
  right: number;
  y: number;
  view: Rect;
  time: number;
  scroll: number | null;
  first: boolean;
  even: boolean;
  section: number;
  repeated: boolean;
  locked: boolean;
}

type Fields = Record<string, unknown>;

const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const fields = (value: unknown): Fields | null => (value && typeof value === 'object' ? (value as Fields) : null);

function readRect(value: unknown): Rect | null {
  const raw = fields(value);
  if (!raw || !finite(raw.left) || !finite(raw.top) || !finite(raw.right) || !finite(raw.bottom)) return null;
  return {left: raw.left, top: raw.top, right: raw.right, bottom: raw.bottom};
}

export function readChipAnchor(value: unknown): HeaderFooterAnchor | null {
  const raw = fields(value);
  const view = readRect(raw?.view);
  if (!raw || !view || (raw.kind !== 'header' && raw.kind !== 'footer')) return null;
  if (!finite(raw.page) || !finite(raw.left) || !finite(raw.right) || !finite(raw.y) || !finite(raw.time) || !finite(raw.section)) return null;
  return {
    kind: raw.kind,
    page: raw.page,
    left: raw.left,
    right: raw.right,
    y: raw.y,
    view,
    time: raw.time,
    scroll: finite(raw.scroll) ? raw.scroll : null,
    first: raw.first === true,
    even: raw.even === true,
    section: raw.section,
    repeated: raw.repeated === true,
    locked: raw.locked === true,
  };
}

export const CHIP_MARGIN = 8;

export function chipSpot(anchor: HeaderFooterAnchor, host: Rect, width: number, height: number, scroll: number | null): {x: number; y: number} | null {
  const dy = host.top + (scroll !== null && anchor.scroll !== null ? anchor.scroll - scroll : 0);
  const line = anchor.y + dy;
  const area = {
    left: Math.max(anchor.view.left + host.left, host.left),
    top: Math.max(anchor.view.top + host.top, host.top),
    right: Math.min(anchor.view.right + host.left, host.right),
    bottom: Math.min(anchor.view.bottom + host.top, host.bottom),
  };
  const top = anchor.kind === 'header' ? line : line - height;
  if (top < area.top || top + height > area.bottom) return null;
  const right = Math.min(anchor.right + host.left, area.right - CHIP_MARGIN);
  if (right - width < area.left + CHIP_MARGIN) return null;
  return {x: right - width, y: top};
}
