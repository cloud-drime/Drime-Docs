import {SpecialCharactersIcon} from '@drime-docs/icons';
import {message} from '../../../i18n';
import type {OfficeCommand} from '../../../commands/command';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {drawingCommands, symbolDialog} from '../../../media/drawing-commands';
import {useCanEditGrid} from '../cell-state';
import {CELL_DRAWINGS, currentCellDrawing} from './drawings';

const {commands, useInsertState} = drawingCommands({
  ...CELL_DRAWINGS,
  current: currentCellDrawing,
  useCanInsert: useCanEditGrid,
  insertImages: ({call}, urls, token) => call('asc_addImageDrawingObject', urls, undefined, token),
  replaceImage: ({engine}, url) => engine.client.host('mediaReplaceImageUrl', url),
  startShape: ({engine}, preset) => void engine.client.host('cellStartShape', preset),
  cancelShape: ({engine}) => void engine.client.host('cellEndShape'),
  insertTextArt: ({engine}, preset) => {
    void engine.client.host('cellAddTextArt', preset);
    engine.focus();
  },
  changeShape: ({call}, preset) => void call('asc_changeShapeType', preset),
  arrange: ({call}, level) => void call('asc_setSelectedDrawingObjectLayer', level),
  align: ({call}, align) => void call('asc_setSelectedDrawingObjectAlign', align),
  distribute: ({call}, axis) => void call(axis === 'horizontal' ? 'asc_DistributeSelectedDrawingObjectHor' : 'asc_DistributeSelectedDrawingObjectVer'),
  group: ({call}, grouped) => void call(grouped ? 'asc_groupGraphicsObjects' : 'asc_unGroupGraphicsObjects'),
  settingsLabel: message('Object settings'),
  upstream: {
    insertImage: 'Toolbar.onInsertImageMenu',
    selectionTools: 'DocumentHolder.onImgGroup',
    rotate: 'DocumentHolder.onImgRotate',
    flip: 'DocumentHolder.onImgFlip',
  },
});

export const INSERT_COMMANDS: OfficeCommand[] = [
  ...commands,
  {
    id: 'insert.symbol',
    label: message('Special characters'),
    icon: <SpecialCharactersIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onInsertSymbolClick',
    useCommandState: useInsertState,
    run: async ({engine}) => {
      const [font, SymbolDialog] = await Promise.all([engine.client.host<string | null>('mediaCaretFont'), symbolDialog()]);
      await openEngineDialog(engine, SymbolDialog, font ? {initialFont: font} : {});
      engine.focus();
    },
  },
];
