import {useEngineValue} from '../../../engine/engine-context';
import {shallowEqual} from '../../../engine/engine-store';
import {useEditorMode} from '../../../commands/command-context';

type HorizontalAlign = 'left' | 'center' | 'right' | 'justify';
type VerticalAlign = 'top' | 'middle' | 'bottom';

export interface TableState {
  name: string;
  style: string | null;
  header: boolean;
  total: boolean;
  bandRows: boolean;
  firstColumn: boolean;
  lastColumn: boolean;
  bandColumns: boolean;
  filterButton: boolean;
}

export interface CellFormat {
  numType: number | null;
  numFormat: string;
  fontName: string;
  fontSize: number | null;
  fontColor: string | null;
  fill: string | null;
  subscript: boolean;
  superscript: boolean;
  align: HorizontalAlign | null;
  valign: VerticalAlign | null;
  wrap: boolean;
  shrink: boolean;
  angle: number;
  indent: number;
  merge: number;
  style: string | null;
  table: TableState | null;
  selectionType: number;
  locked: boolean;
}

export const MERGE = {disabled: -1, none: 0, merge: 1, center: 2, across: 3} as const;

const CELL_SELECTIONS = new Set([1, 2, 3, 4]);

export function useCellFormat<T>(select: (format: CellFormat) => T, fallback: T): T {
  return useEngineValue('cell:format', args => (args[0] ? select(args[0] as CellFormat) : fallback), fallback, shallowEqual as (a: T, b: T) => boolean);
}

export function useCanFormatCells(): boolean {
  const mode = useEditorMode();
  const ok = useCellFormat(format => !format.locked && CELL_SELECTIONS.has(format.selectionType), true);
  return mode !== 'view' && ok;
}

export function useCanFormatText(): boolean {
  const mode = useEditorMode();
  const locked = useCellFormat(format => format.locked, false);
  return mode !== 'view' && !locked;
}
