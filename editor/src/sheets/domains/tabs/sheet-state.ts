import {createContext} from 'react';
import {useEngineValue} from '../../../engine/engine-context';
import {shallowEqual} from '../../../engine/engine-store';

export interface SheetTab {
  index: number;
  name: string;
  hidden: boolean;
  color: string | null;
}

export interface SheetList {
  active: number;
  sheets: SheetTab[];
  locked: boolean;
}

const EMPTY: SheetList = {active: 0, sheets: [], locked: false};
const NO_COUNTS: number[] = [];

export const RENAMING = 'sheets:renaming';

export const SheetIndexContext = createContext<number | null>(null);

export function useSheetList(): SheetList {
  return useEngineValue('cell:sheets', args => (args[0] as SheetList) ?? EMPTY, EMPTY, shallowEqual);
}

export function useCommentCounts(): number[] {
  return useEngineValue('cell:comment-counts', args => (Array.isArray(args[0]) ? (args[0] as number[]) : NO_COUNTS), NO_COUNTS, shallowEqual);
}

export function useRenaming(): number | null {
  return useEngineValue(RENAMING, args => (typeof args[0] === 'number' ? (args[0] as number) : null), null);
}
