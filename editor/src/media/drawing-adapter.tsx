import {createContext, ReactNode, useContext} from 'react';
import type {EngineHandle} from '../engine/engine-context';
import type {WireDrawing} from './drawing';
import {shapeProps} from './wire';

export interface DrawingAdapter {
  useDrawing(): WireDrawing | null;
  apply(engine: EngineHandle, fields: Record<string, unknown>): Promise<unknown>;
  wrap?: boolean;
  fitMargins?: boolean;
  editableSize?: boolean;
  anchor?: boolean;
  advanced?: boolean;
}

const DrawingAdapterContext = createContext<DrawingAdapter | null>(null);

export function DrawingAdapterProvider({adapter, children}: {adapter: DrawingAdapter; children: ReactNode}) {
  return <DrawingAdapterContext.Provider value={adapter}>{children}</DrawingAdapterContext.Provider>;
}

export function useDrawingAdapter(): DrawingAdapter {
  const adapter = useContext(DrawingAdapterContext);
  if (!adapter) throw new Error('No drawing adapter');
  return adapter;
}

export function applyShapeWith(adapter: DrawingAdapter, engine: EngineHandle, fields: Record<string, unknown>) {
  return adapter.apply(engine, {ShapeProperties: shapeProps(fields)});
}
