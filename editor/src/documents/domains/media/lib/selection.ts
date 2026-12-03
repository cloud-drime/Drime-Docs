import {useEngineValue} from '../../../../engine/engine-context';
import type {WireDrawing} from '../../../../media/drawing';
import {SELECT_ELEMENT} from '../../../../media/constants';

export * from '../../../../media/drawing';

function selectedDrawing(elements: unknown): WireDrawing | null {
  if (!Array.isArray(elements)) return null;
  for (let index = elements.length - 1; index >= 0; index--) {
    const element = elements[index] as {ObjectType?: number; ObjectValue?: WireDrawing};
    if (element?.ObjectType === SELECT_ELEMENT.Image) return element.ObjectValue ?? null;
  }
  return null;
}

const NONE: readonly unknown[] = [];

interface FocusElement {
  ObjectType?: number;
  ObjectValue?: {CanAddImage?: boolean; Locked?: boolean};
}

export function useSelectedDrawing(): WireDrawing | null {
  return useEngineValue('asc_onFocusObject', args => selectedDrawing(args[0]), null);
}

export function useInEquation(): boolean {
  return useEngineValue(
    'asc_onFocusObject',
    args => (Array.isArray(args[0]) ? (args[0] as FocusElement[]).some(e => e?.ObjectType === SELECT_ELEMENT.Math) : false),
    false,
  );
}

export function currentDrawing(engine: {store: {get: (name: string) => unknown[] | undefined}}): WireDrawing | null {
  return selectedDrawing(engine.store.get('asc_onFocusObject')?.[0] ?? NONE);
}

export function useCanInsertDrawing(): boolean {
  return useEngineValue(
    'asc_onFocusObject',
    args => {
      const elements = args[0];
      if (!Array.isArray(elements)) return true;
      const para = (elements as FocusElement[]).find(e => e?.ObjectType === SELECT_ELEMENT.Paragraph)?.ObjectValue;
      return para ? para.CanAddImage !== false && para.Locked !== true : true;
    },
    true,
  );
}
