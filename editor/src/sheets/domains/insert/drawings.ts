import {type EngineHandle, useEngineValue} from '../../../engine/engine-context';
import type {DrawingAdapter} from '../../../media/drawing-adapter';
import type {WireDrawing} from '../../../media/drawing';
import {imgProps} from '../../../media/wire';

export function useCellDrawing(): WireDrawing | null {
  return useEngineValue('cell:drawing', args => (args[0] as WireDrawing | null | undefined) ?? null, null);
}

export function currentCellDrawing(engine: EngineHandle): WireDrawing | null {
  return (engine.store.get('cell:drawing')?.[0] as WireDrawing | null | undefined) ?? null;
}

export const CELL_DRAWINGS: DrawingAdapter = {
  useDrawing: useCellDrawing,
  apply: (engine, fields) => engine.client.call('asc_setGraphicObjectProps', imgProps(fields)),
  editableSize: true,
  anchor: true,
  advanced: false,
};
