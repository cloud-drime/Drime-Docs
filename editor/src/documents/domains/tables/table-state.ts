import {useEffect, useMemo, useState} from 'react';
import {useEngine, useEngineValue} from '../../../engine/engine-context';
import {useEditorMode} from '../../../commands/command-context';
import {ALL_SIDES, type BorderStyle, type CaretBorders, caretView, currentBorder, type CurrentBorder, DEFAULT_BORDER_PT, SELECT_ELEMENT_TABLE, Wire} from './table-wire';

export interface TableContext {
  inTable: boolean;
  tableLocked: boolean;
  headerLocked: boolean;
  canInsertTable: boolean;
  canEditTable: boolean;
  canMerge: boolean;
  canSplit: boolean;
  canUnmerge: boolean;
  canSort: boolean;
  headerRows: number;
  currentRow: number;
  caretBorders: CaretBorders | null;
  protected: boolean;
}

export function caretBordersOf(engine: {store: {get(name: string): unknown[] | undefined}}): CaretBorders | null {
  return (engine.store.get(CONTEXT_EVENT)?.[0] as Partial<TableContext> | undefined)?.caretBorders ?? null;
}

export type {BorderStyle};
export const DEFAULT_BORDER_STYLE: BorderStyle = {pt: DEFAULT_BORDER_PT, color: null, target: ALL_SIDES};

const CONTEXT_EVENT = 'docs:tables:context';
export const BORDER_STYLE_EVENT = 'docs:tables:border-style';

export function pickTable(objects: unknown): Wire | null {
  if (!Array.isArray(objects)) return null;
  const found = objects.find(object => object?.ObjectType === SELECT_ELEMENT_TABLE);
  return (found?.ObjectValue as Wire) ?? null;
}

export function useTableProps(): Wire | null {
  return useEngineValue<Wire | null>('asc_onFocusObject', args => pickTable(args[0]), null);
}

function useInTable(): boolean {
  return useEngineValue('asc_onFocusObject', args => !!pickTable(args[0]), false);
}

export function useTableField<T>(select: (table: Wire) => T, fallback: T): T {
  return useEngineValue('asc_onFocusObject', args => {
    const table = pickTable(args[0]);
    return table ? select(table) : fallback;
  }, fallback);
}

export function useTableContextFlag(flag: keyof TableContext): boolean {
  return useEngineValue(CONTEXT_EVENT, args => !!(args[0] as Partial<TableContext> | undefined)?.[flag], false);
}

export function useTableContextNumber(field: 'headerRows' | 'currentRow'): number {
  return useEngineValue(CONTEXT_EVENT, args => Number((args[0] as Partial<TableContext> | undefined)?.[field] ?? 0), 0);
}

export function useCanInsertTable(): boolean {
  const can = useTableContextFlag('canInsertTable');
  const mode = useEditorMode();
  return can && mode !== 'view';
}

export function useCanFormatTable(): boolean {
  const inTable = useInTable();
  const mode = useEditorMode();
  return inTable && mode !== 'view';
}

export function useBorderStyle(): BorderStyle {
  return useEngineValue(BORDER_STYLE_EVENT, args => ({...DEFAULT_BORDER_STYLE, ...(args[0] as Partial<BorderStyle>)}), DEFAULT_BORDER_STYLE);
}

export function useCurrentBorder(): CurrentBorder {
  const {target} = useBorderStyle();
  const table = useTableProps();
  const caret = useEngineValue(CONTEXT_EVENT, args => (args[0] as Partial<TableContext> | undefined)?.caretBorders ?? null, null);
  return useMemo(() => currentBorder(caretView(table, caret), target), [table, caret, target]);
}

export type SortProblem = 'rows' | 'merged' | 'comments' | 'tracking';

const sortChecks = new WeakMap<object, Promise<SortProblem | null>>();

export function useSortProblem(): SortProblem | null | undefined {
  const engine = useEngine();
  const focus = useEngineValue('asc_onFocusObject', args => args, null as unknown[] | null);
  const possible = useTableContextFlag('canSort');
  const [problem, setProblem] = useState<SortProblem | null | undefined>(undefined);
  useEffect(() => {
    if (!possible || !focus) {
      setProblem('rows');
      return;
    }
    let alive = true;
    let check = sortChecks.get(focus);
    if (!check) {
      check = engine.client.host<SortProblem | null>('tablesSortCheck').then(result => result ?? null, () => 'rows' as const);
      sortChecks.set(focus, check);
    }
    setProblem(undefined);
    void check.then(result => {
      if (alive) setProblem(result);
    });
    return () => {
      alive = false;
    };
  }, [engine, focus, possible]);
  return problem;
}

export function useHasSelectedText(): boolean {
  const engine = useEngine();
  const focus = useEngineValue('asc_onFocusObject', args => args, null as unknown[] | null);
  const [has, setHas] = useState(false);
  useEffect(() => {
    let alive = true;
    engine.client
      .call<string>('asc_GetSelectedText')
      .then(text => {
        if (alive) setHas(!!text && text.length > 0);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [engine, focus]);
  return has;
}
