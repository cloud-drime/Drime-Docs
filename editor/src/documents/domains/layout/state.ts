import {type EngineHandle, useEngineValue} from '../../../engine/engine-context';

interface HeaderFooterState {
  type: number;
  position: number | null;
  differentFirst: boolean | null;
  differentEvenOdd: boolean | null;
  linkToPrevious: boolean | null;
  locked: boolean;
  startPageNumber: number;
  numFormat: number;
  headerMargin: number | null;
  footerMargin: number | null;
}

interface LayoutState {
  inHeader: boolean;
  header: HeaderFooterState | null;
  inPara: boolean;
  inImage: boolean;
  inEquation: boolean;
  inFootnote: boolean;
  inControl: boolean;
  paragraphLocked: boolean;
  headerLocked: boolean;
  richEditLock: boolean;
  plainEditLock: boolean;
  richDelLock: boolean;
  plainDelLock: boolean;
  controlPlain: boolean;
  cantPageBreak: boolean;
  suppressLineNumbers: boolean;
  docPropsLocked: boolean;
  headerFooterLocked: boolean;
  autoHyphenation: boolean;
}

const LAYOUT_EVENT = 'docs:layout';
const COLUMNS_EVENT = 'docs:columns';

const EMPTY_STATE: LayoutState = {
  inHeader: false,
  header: null,
  inPara: false,
  inImage: false,
  inEquation: false,
  inFootnote: false,
  inControl: false,
  paragraphLocked: false,
  headerLocked: false,
  richEditLock: false,
  plainEditLock: false,
  richDelLock: false,
  plainDelLock: false,
  controlPlain: false,
  cantPageBreak: false,
  suppressLineNumbers: false,
  docPropsLocked: false,
  headerFooterLocked: false,
  autoHyphenation: false,
};

export function layoutState(engine: EngineHandle): LayoutState {
  return (engine.store.get(LAYOUT_EVENT)?.[0] as LayoutState | undefined) ?? EMPTY_STATE;
}

export function useLayout<T>(select: (state: LayoutState) => T): T {
  return useEngineValue(LAYOUT_EVENT, args => select((args[0] as LayoutState) ?? EMPTY_STATE), select(EMPTY_STATE));
}

export interface ColumnsState {
  equal: boolean;
  num: number;
  total: number;
  space: number;
  sep: boolean;
  cols: {w: number; space: number}[];
}

export function useColumns<T>(select: (state: ColumnsState | null) => T, fallback: T): T {
  return useEngineValue(COLUMNS_EVENT, args => select((args[0] as ColumnsState) ?? null), fallback);
}

export function breaksBlocked(state: LayoutState): boolean {
  return (
    state.paragraphLocked ||
    state.headerLocked ||
    state.richEditLock ||
    state.plainEditLock ||
    state.inEquation ||
    state.richDelLock ||
    state.plainDelLock ||
    state.inHeader ||
    state.inFootnote ||
    state.cantPageBreak
  );
}

export function columnsBlocked(state: LayoutState): boolean {
  return (
    state.paragraphLocked ||
    state.headerLocked ||
    state.richEditLock ||
    state.plainEditLock ||
    state.controlPlain ||
    state.inImage ||
    state.inHeader ||
    state.docPropsLocked
  );
}
