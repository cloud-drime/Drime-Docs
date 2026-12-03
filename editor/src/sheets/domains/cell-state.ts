import {useEngineValue} from '../../engine/engine-context';
import {useEditorMode} from '../../commands/command-context';

export interface CellXfs {
  FontName?: string;
  FontSize?: number;
  FontBold?: boolean;
  FontItalic?: boolean;
  FontUnderline?: boolean;
  FontStrikeout?: boolean;
  HorAlign?: number;
  VertAlign?: number;
  WrapText?: boolean;
  [field: string]: unknown;
}

export interface CellInfo {
  Text?: string;
  SelectionType?: number;
  Multiselect?: boolean;
  Locked?: boolean;
  LockText?: boolean;
  Xfs?: CellXfs;
  [field: string]: unknown;
}

const CELL_EDIT_STATE = {end: 0, start: 1, emptyCell: 2, text: 3, formula: 4, inBar: 5, inCell: 6} as const;

export function useCellInfo<T>(select: (info: CellInfo) => T, fallback: T): T {
  return useEngineValue('asc_onSelectionChanged', args => (args[0] ? select(args[0] as CellInfo) : fallback), fallback);
}

export function useCellEditing(): boolean {
  return useEngineValue('asc_onEditCell', args => args[0] !== CELL_EDIT_STATE.end, false);
}

export function useCanEditCells(): boolean {
  const locked = useCellInfo(info => !!info.Locked, false);
  return useEditorMode() !== 'view' && !locked;
}

export function useCanEditGrid(): boolean {
  const editable = useCanEditCells();
  const editing = useCellEditing();
  return editable && !editing;
}
