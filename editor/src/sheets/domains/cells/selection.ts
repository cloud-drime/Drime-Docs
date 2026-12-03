import {useEngineValue} from '../../../engine/engine-context';

const MAX_ROW = 1048575;
const MAX_COL = 16383;

export interface SelectionBounds {
  c1: number;
  c2: number;
  r1: number;
  r2: number;
}

export function columnLetter(index: number): string {
  let name = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  return name;
}

function columnIndex(name: string): number {
  let value = 0;
  for (const char of name) value = value * 26 + (char.charCodeAt(0) - 64);
  return value - 1;
}

export function parseSelection(name: string): SelectionBounds | null {
  const ref = name.replace(/\$/g, '').split('!').pop()!.toUpperCase();
  const [first, second] = ref.split(':');
  const start = /^([A-Z]*)(\d*)$/.exec(first ?? '');
  const end = /^([A-Z]*)(\d*)$/.exec(second ?? first ?? '');
  if (!start || !end || (!start[1] && !start[2])) return null;
  return {
    c1: start[1] ? columnIndex(start[1]) : 0,
    c2: end[1] ? columnIndex(end[1]) : MAX_COL,
    r1: start[2] ? Number(start[2]) - 1 : 0,
    r2: end[2] ? Number(end[2]) - 1 : MAX_ROW,
  };
}

export function useSelectionBounds(): SelectionBounds | null {
  return useEngineValue('asc_onSelectionNameChanged', args => parseSelection(String(args[0] ?? '')), null, sameBounds);
}

function sameBounds(a: SelectionBounds | null, b: SelectionBounds | null) {
  return a === b || (!!a && !!b && a.c1 === b.c1 && a.c2 === b.c2 && a.r1 === b.r1 && a.r2 === b.r2);
}

export const rowCount = (bounds: SelectionBounds) => bounds.r2 - bounds.r1 + 1;
export const columnCount = (bounds: SelectionBounds) => bounds.c2 - bounds.c1 + 1;

export function rowsText(bounds: SelectionBounds): string {
  return bounds.r1 === bounds.r2 ? String(bounds.r1 + 1) : `${bounds.r1 + 1}–${bounds.r2 + 1}`;
}

export function columnsText(bounds: SelectionBounds): string {
  return bounds.c1 === bounds.c2 ? columnLetter(bounds.c1) : `${columnLetter(bounds.c1)}–${columnLetter(bounds.c2)}`;
}
