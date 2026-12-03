import {message, type MessageDescriptor} from '../../../i18n';
import type {EngineHandle} from '../../../engine/engine-context';
import type {MarginValues} from './constants';

export interface SectionProps {
  W: number;
  H: number;
  Orientation: number;
  LeftMargin: number;
  TopMargin: number;
  RightMargin: number;
  BottomMargin: number;
  Gutter: number;
  GutterAtTop: boolean;
  GutterRTL?: boolean;
  MirrorMargins: boolean;
}

export const SECTION_EVENT = 'docs:section';

export function readSection(engine: EngineHandle) {
  return engine.client.host<SectionProps>('layoutGetSection');
}

export const MIN_TEXT_WIDTH_MM = 12.7;
export const MIN_TEXT_HEIGHT_MM = 2.6;

const MARGIN_W_ERROR = message('The left and right margins are too large for the page width.');
const MARGIN_H_ERROR = message('The top and bottom margins are too large for the page height.');

export function pageSizeError(
  section: SectionProps,
  width = section.W,
  height = section.H,
  left = section.LeftMargin,
  right = section.RightMargin,
  top = section.TopMargin,
  bottom = section.BottomMargin,
): MessageDescriptor | null {
  const gutterLeft = section.GutterAtTop ? 0 : section.Gutter;
  const gutterTop = section.GutterAtTop ? section.Gutter : 0;
  if (left + right + gutterLeft > width - MIN_TEXT_WIDTH_MM) return MARGIN_W_ERROR;
  if (top + bottom + gutterTop > height - MIN_TEXT_HEIGHT_MM) return MARGIN_H_ERROR;
  return null;
}

export const MARGIN_ERRORS = {width: MARGIN_W_ERROR, height: MARGIN_H_ERROR};

const LAST_MARGINS_KEY = 'docs.page-margins.last';

export function readLastMargins(): MarginValues | null {
  try {
    const value = JSON.parse(localStorage.getItem(LAST_MARGINS_KEY) ?? 'null');
    return Array.isArray(value) && value.length === 4 && value.every(v => typeof v === 'number') ? (value as MarginValues) : null;
  } catch {
    return null;
  }
}

export function rememberLastMargins(value: MarginValues) {
  try {
    localStorage.setItem(LAST_MARGINS_KEY, JSON.stringify(value));
  } catch {}
}

export function marginsMatch(section: Pick<SectionProps, 'TopMargin' | 'LeftMargin' | 'BottomMargin' | 'RightMargin'> | null | undefined, value: MarginValues): boolean {
  return (
    !!section &&
    Math.abs(section.TopMargin - value[0]) < 0.1 &&
    Math.abs(section.LeftMargin - value[1]) < 0.1 &&
    Math.abs(section.BottomMargin - value[2]) < 0.1 &&
    Math.abs(section.RightMargin - value[3]) < 0.1
  );
}

export function sizeMatches(w: number | undefined, h: number | undefined, size: [number, number]): boolean {
  if (w === undefined || h === undefined) return false;
  const same = Math.abs(w - size[0]) < 0.1 && Math.abs(h - size[1]) < 0.1;
  const rotated = Math.abs(w - size[1]) < 0.1 && Math.abs(h - size[0]) < 0.1;
  return same || rotated;
}

export function hexToRgb(hex: string): [number, number, number] {
  const value = hex.replace('#', '');
  const full = value.length === 3 ? value.replace(/(.)/g, '$1$1') : value;
  const number = parseInt(full, 16);
  return [(number >> 16) & 255, (number >> 8) & 255, number & 255];
}

export function rgbToHex([r, g, b]: [number, number, number]): string {
  return `#${[r, g, b].map(v => v.toString(16).padStart(2, '0')).join('')}`;
}
