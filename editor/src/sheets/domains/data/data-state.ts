import {shallowEqual} from '../../../engine/engine-store';
import {useEngineValue} from '../../../engine/engine-context';
import {useEditorMode} from '../../../commands/command-context';
import {type CellInfo, useCellEditing} from '../cell-state';

interface FilterState {
  on: boolean | null;
  applied: boolean;
  slicer: boolean;
}

const NO_FILTER: FilterState = {on: false, applied: false, slicer: false};

const OBJECT_SELECTION = 6;

interface WireFilterInfo {
  IsAutoFilter?: boolean | null;
  IsApplyAutoFilter?: boolean;
  IsSlicerAdded?: boolean;
}

function useSelected<T>(select: (info: CellInfo) => T, fallback: T, equal?: (a: T, b: T) => boolean) {
  return useEngineValue('asc_onSelectionChanged', args => (args[0] ? select(args[0] as CellInfo) : fallback), fallback, equal);
}

export function useFilterState(): FilterState {
  return useSelected(
    info => {
      const filter = info.AutoFilterInfo as WireFilterInfo | null | undefined;
      return {
        on: filter ? (filter.IsAutoFilter ?? null) : null,
        applied: filter?.IsApplyAutoFilter === true,
        slicer: !!filter?.IsSlicerAdded,
      };
    },
    NO_FILTER,
    shallowEqual,
  );
}

export function usePivotName(): string | null {
  return useSelected(info => ((info.PivotTableInfo as {Name?: string} | null | undefined)?.Name ?? (info.PivotTableInfo ? '' : null)), null);
}

export function useIsRange(): boolean {
  return useEngineValue('asc_onSelectionNameChanged', args => /:/.test(String(args[0] ?? '')), false);
}

export function useCanEditData(): boolean {
  const mode = useEditorMode();
  const editing = useCellEditing();
  const blocked = useSelected(info => !!info.UserProtected || info.SelectionType === OBJECT_SELECTION, false);
  return mode !== 'view' && !editing && !blocked;
}

export function useCanSlice(): boolean {
  return useSelected(info => !!info.PivotTableInfo || !!info.FormatTableInfo, false);
}
