import type {ReactNode} from 'react';
import {
  ChartIcon,
  DiagramIcon,
  EmbedSheetIcon,
  EquationIcon,
  FullscreenIcon,
  SymbolIcon,
  VideoIcon,
  WrapBehindIcon,
  WrapBoundaryIcon,
  WrapInFrontIcon,
  WrapInlineIcon,
  WrapSquareIcon,
  WrapThroughIcon,
  WrapTightIcon,
  WrapTopBottomIcon,
} from '@drime-docs/icons';
import {message, type MessageDescriptor} from '../../../i18n';
import {type EngineHandle, useEngine} from '../../../engine/engine-context';
import type {OfficeCommand} from '../../../commands/command';
import {lazyModule} from '../../../shell/deferred';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {ALIGN_TO, WRAP} from '../../../media/constants';
import {drawingCommands, drawingFacts, symbolDialog} from '../../../media/drawing-commands';
import {applyImage} from './lib/apply';
import {insertVideo} from '../../../media/video';
import {currentDrawing, drawingKind, useCanInsertDrawing, useInEquation} from './lib/selection';
import {DOC_DRAWINGS} from './lib/drawings';

export const advancedDialog = lazyModule(() => import('./dialogs/object-advanced-dialog').then(module => module.ObjectAdvancedDialog));

const alignTarget = (engine: EngineHandle) => (drawingFacts(engine).count < 2 ? ALIGN_TO.Margin : ALIGN_TO.Selected);

const {commands, onDrawing, useInsertState} = drawingCommands({
  ...DOC_DRAWINGS,
  current: currentDrawing,
  useCanInsert: useCanInsertDrawing,
  insertImages: ({call}, urls, token) => call('AddImageUrl', urls, null, token),
  replaceImage: ({engine}, url) => applyImage(engine, {ImageUrl: url}),
  startShape: ({engine, call}, preset) => {
    void engine.client.host('mediaArmShapeLook', preset);
    void call('StartAddShape', preset, true);
  },
  cancelShape: ({call}) => void call('StartAddShape', '', false),
  insertTextArt: ({call}, preset) => void call('AddTextArt', preset),
  changeShape: ({call}, preset) => void call('ChangeShapeType', preset),
  arrange: ({engine}, level) => applyImage(engine, {ChangeLevel: level}),
  align: ({engine, call}, align) => void call('put_ShapesAlign', align, alignTarget(engine)),
  distribute: ({engine, call}, axis) => void call(axis === 'horizontal' ? 'DistributeHorizontally' : 'DistributeVertically', alignTarget(engine)),
  group: ({engine}, grouped) => applyImage(engine, {Group: grouped ? 1 : -1}),
  rotatable: drawing => drawingKind(drawing) !== 'chart' && !drawing.PluginGuid,
  settingsLabel: message('Image settings'),
});

function wrapCommand(id: string, value: number, label: MessageDescriptor, icon: ReactNode): OfficeCommand {
  return onDrawing({
    id,
    label,
    icon,
    upstream: 'ImageSettings.onSelectWrap',
    when: drawing => !!drawing.CanBeFlow && !drawing.FromGroup,
    checkedBy: drawing => drawing.WrappingStyle === value,
    run: ({engine}) => engine.client.host('mediaSetWrap', value),
  });
}

const useEquationState = () => ({enabled: useInEquation()});

export const MEDIA_COMMANDS: OfficeCommand[] = [
  ...commands,
  {
    id: 'media.insert-chart',
    label: message('Chart'),
    icon: <ChartIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onSelectChart',
    useCommandState: useInsertState,
    run: ({call}, value) => void call('asc_addChartDrawingObject', Number(value ?? 0), undefined, true),
  },
  {
    id: 'media.insert-equation',
    label: message('Insert new equation'),
    icon: <EquationIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onInsertEquationClick',
    useCommandState: () => {
      const canInsertDrawing = useCanInsertDrawing();
      const inEquation = useInEquation();
      return {enabled: canInsertDrawing && !inEquation};
    },
    run: ({call}, value) => void (value === undefined ? call('asc_AddMath') : call('asc_AddMath', Number(value))),
  },
  {
    id: 'media.equation-symbol',
    label: message('Insert equation'),
    icon: <EquationIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.fillEquations',
    useCommandState: useInsertState,
    run: ({call}, value) => void call('asc_AddMath', Number(value)),
  },
  {
    id: 'media.insert-video',
    label: message('Video'),
    icon: <VideoIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onInsertVideo',
    useCommandState: () => {
      const canInsert = useCanInsertDrawing();
      const videos = useEngine().host.videos;
      return {enabled: canInsert && !!videos};
    },
    run: async ({engine}) => {
      await insertVideo(engine, 'videoInsert');
    },
  },
  {
    id: 'media.insert-symbol',
    label: message('Symbol'),
    icon: <SymbolIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onInsertSymbolClick',
    useCommandState: useInsertState,
    run: async ({engine}) => openEngineDialog(engine, await symbolDialog(), {}),
  },
  {
    id: 'media.insert-smart-art',
    label: message('Smart diagram'),
    icon: <DiagramIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onInsertSmartArt',
    useCommandState: useInsertState,
    run: ({call}, value) => void call('asc_createSmartArt', Number(value)),
  },
  {
    id: 'media.insert-spreadsheet',
    label: message('Embedded spreadsheet'),
    icon: <EmbedSheetIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onInsertTableClick:sse',
    useCommandState: useInsertState,
    run: ({engine}) => engine.client.host('mediaOpenFrameEditor', 'ole'),
  },

  {
    id: 'media.equation-linear',
    label: message('Current - Linear'),
    edits: true,
    upstream: 'DocumentHolder.convertEquation',
    useCommandState: useEquationState,
    run: ({call}) => void call('asc_ConvertMathView', true, false),
  },
  {
    id: 'media.equation-professional',
    label: message('Current - Professional'),
    edits: true,
    upstream: 'DocumentHolder.convertEquation',
    useCommandState: useEquationState,
    run: ({call}) => void call('asc_ConvertMathView', false, false),
  },
  {
    id: 'media.equation-all-linear',
    label: message('All - Linear'),
    edits: true,
    upstream: 'DocumentHolder.convertEquation',
    useCommandState: useEquationState,
    run: ({call}) => void call('asc_ConvertMathView', true, true),
  },
  {
    id: 'media.equation-all-professional',
    label: message('All - Professional'),
    edits: true,
    upstream: 'DocumentHolder.convertEquation',
    useCommandState: useEquationState,
    run: ({call}) => void call('asc_ConvertMathView', false, true),
  },

  wrapCommand('media.wrap-inline', WRAP.Inline, message('Inline'), <WrapInlineIcon size="sm" />),
  wrapCommand('media.wrap-square', WRAP.Square, message('Square'), <WrapSquareIcon size="sm" />),
  wrapCommand('media.wrap-tight', WRAP.Tight, message('Tight'), <WrapTightIcon size="sm" />),
  wrapCommand('media.wrap-through', WRAP.Through, message('Through'), <WrapThroughIcon size="sm" />),
  wrapCommand('media.wrap-top-bottom', WRAP.TopAndBottom, message('Top and bottom'), <WrapTopBottomIcon size="sm" />),
  wrapCommand('media.wrap-in-front', WRAP.InFront, message('In front of text'), <WrapInFrontIcon size="sm" />),
  wrapCommand('media.wrap-behind', WRAP.Behind, message('Behind text'), <WrapBehindIcon size="sm" />),
  onDrawing({
    id: 'media.edit-wrap-boundary',
    label: message('Edit wrap boundary'),
    icon: <WrapBoundaryIcon size="sm" />,
    upstream: 'DocumentHolder.onImgWrapPolygon',
    when: drawing => drawing.WrappingStyle === WRAP.Tight || drawing.WrappingStyle === WRAP.Through,
    run: ({call}) => void call('StartChangeWrapPolygon'),
  }),

  onDrawing({
    id: 'media.fit-margins',
    label: message('Fit to margins'),
    icon: <FullscreenIcon size="sm" />,
    upstream: 'ImageSettings.setFitMargins',
    run: ({engine}) => {
      const drawing = currentDrawing(engine);
      return engine.client.host('mediaFitToMargins', drawing?.Width ?? 0, drawing?.Height ?? 0, drawing?.WrappingStyle);
    },
  }),
  onDrawing({
    id: 'media.edit-chart-data',
    label: message('Edit data'),
    icon: <ChartIcon size="sm" />,
    upstream: 'ChartSettings.setEditData',
    when: drawing => drawingKind(drawing) === 'chart',
    run: ({call}) => void call('asc_editChartInFrameEditor'),
  }),
  onDrawing({
    id: 'media.advanced',
    label: message('Advanced settings'),
    upstream: 'ImageSettings.openAdvancedSettings',
    run: async ({engine}) => openEngineDialog(engine, await advancedDialog(), {}),
  }),
];
