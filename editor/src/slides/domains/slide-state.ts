import {useEditorMode} from '../../commands/command-context';
import {useEngineValue} from '../../engine/engine-context';

interface SlideState {
  count: number;
  current: number;
  hidden: boolean[];
  selected: number[];
  thumbnails: boolean;
  notes: boolean;
  width: number;
  height: number;
}

export interface SlideLayout {
  index: number;
  type: number;
  name: string;
  image: string;
  width: number;
  height: number;
}

interface SlideView {
  rulers: boolean;
  smartGuides: boolean;
}

type FocusKind = 'slide' | 'paragraph' | 'shape' | 'image' | 'chart' | 'table' | 'math' | 'hyperlink' | 'animation' | 'other';

// Each kind of focused object carries its own engine property set.
export type EngineObject = Record<string, any>;

export interface FocusObject {
  kind: FocusKind;
  value: EngineObject;
}

const FALLBACK_STATE: SlideState = {count: 0, current: 0, hidden: [], selected: [], thumbnails: true, notes: true, width: 12192000, height: 6858000};
const NO_LAYOUTS: SlideLayout[] = [];
const NO_OBJECTS: FocusObject[] = [];

const KINDS: Record<number, FocusKind> = {0: 'paragraph', 1: 'table', 2: 'image', 4: 'hyperlink', 6: 'shape', 8: 'slide', 9: 'chart', 10: 'math', 13: 'animation'};

export function useSlideState<T>(select: (state: SlideState) => T): T {
  return useEngineValue('slide:state', args => select((args[0] as SlideState | undefined) ?? FALLBACK_STATE), select(FALLBACK_STATE));
}

export function useSlideLayouts(): SlideLayout[] {
  return useEngineValue('slide:layouts', args => (args[0] as SlideLayout[] | undefined) ?? NO_LAYOUTS, NO_LAYOUTS);
}

export function useSlideView<T>(select: (view: SlideView) => T, fallback: T): T {
  return useEngineValue('slide:view', args => (args[0] ? select(args[0] as SlideView) : fallback), fallback);
}

export function focusObjects(args: unknown[]): FocusObject[] {
  const list = args[0];
  if (!Array.isArray(list)) return NO_OBJECTS;
  return list.map(item => ({kind: KINDS[Number(item?.ObjectType)] ?? 'other', value: (item?.ObjectValue ?? {}) as EngineObject}));
}

export function useFocusObjects<T>(select: (objects: FocusObject[]) => T, fallback: T): T {
  return useEngineValue('asc_onFocusObject', args => select(focusObjects(args)), fallback);
}

export function useCurrentLayoutIndex(): number | null {
  return useFocusObjects(objects => {
    const slide = objects.find(object => object.kind === 'slide');
    const index = slide?.value.LayoutIndex;
    return typeof index === 'number' ? index : null;
  }, null);
}

export function useTextSelected(): boolean {
  return useFocusObjects(objects => objects.some(object => object.kind === 'paragraph'), false);
}

export const useEditing = () => useEditorMode() !== 'view';
