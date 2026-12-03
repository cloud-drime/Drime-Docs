import {message} from '../../../i18n';
import type {CommandContext, OfficeCommand} from '../../../commands/command';
import {useEngineValue} from '../../../engine/engine-context';
import {applyShape, currentSelection, ObjectSelection, selectionOf, shapeFill, shapeLine} from './object-wire';

const sameSelection = (a: ObjectSelection | null, b: ObjectSelection | null) => JSON.stringify(a) === JSON.stringify(b);

export function useObjectSelection(): ObjectSelection | null {
  return useEngineValue('asc_onFocusObject', selectionOf, null, sameSelection);
}

const useShapeEditable = () => useEngineValue('asc_onFocusObject', args => {
  const selection = selectionOf(args);
  return selection?.kind === 'shape' && !selection.locked;
}, false);

const DEFAULT_LINE = '#000000';

function shapeCommand<V>(id: string, label: ReturnType<typeof message>, upstream: string, fields: (value: V, selection: ObjectSelection) => Record<string, unknown>): OfficeCommand {
  return {
    id,
    label,
    edits: true,
    upstream,
    useCommandState: () => ({enabled: useShapeEditable()}),
    run: ({engine}: CommandContext, value) => {
      const selection = currentSelection(engine);
      if (selection?.kind === 'shape') return applyShape(engine, fields(value as V, selection));
    },
  };
}

export const OBJECT_COMMANDS: OfficeCommand[] = [
  shapeCommand('context.shape-fill', message('Fill color'), 'ShapeSettings.onColorsBackSelect', (value: string | null) => ({Fill: shapeFill(value)})),
  shapeCommand('context.shape-line-color', message('Border color'), 'ShapeSettings.onColorsBorderSelect', (value: string | null, {line}) => ({
    Stroke: shapeLine({color: value ?? DEFAULT_LINE, pt: value === null ? 0 : line.pt || 1, dash: line.dash, transparent: line.transparent}),
  })),
  shapeCommand('context.shape-line-weight', message('Border weight'), 'ShapeSettings.onBorderSizeSelect', (pt: number, {line}) => ({
    Stroke: shapeLine({color: line.color ?? DEFAULT_LINE, pt, dash: line.dash, transparent: line.transparent}),
  })),
  shapeCommand('context.shape-line-dash', message('Border dash'), 'ShapeSettings.onBorderTypeSelect', (dash: number, {line}) => ({
    Stroke: shapeLine({color: line.color ?? DEFAULT_LINE, pt: line.pt || 1, dash, transparent: line.transparent}),
  })),
];
