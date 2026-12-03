import {ImageIcon, PenToolIcon, ShapeIcon} from '@drime-docs/icons';
import {message} from '../../../i18n';
import {cmd, type MenuNode, sep} from '../../../commands/command';
import {preloadMediaGalleries} from '../../../media/lazy-galleries';
import {preloadDrawingDialogs} from '../../../media/drawing-commands';
import {ALIGN_NODE, ARRANGE_NODE, CROP_NODE, IMAGE_SOURCE_NODES, MERGE_NODE, REPLACE_IMAGE_NODE, ROTATE_NODE, shapesNode, textArtNode} from '../../../media/drawing-menus';
import {drawingPanels} from '../../../media/drawing-panels';
import type {SheetsDomain} from '../domain';
import {INSERT_COMMANDS} from './commands';
import {CELL_DRAWINGS, useCellDrawing} from './drawings';

const PANELS = drawingPanels(CELL_DRAWINGS);

const IMAGE_MENU: MenuNode = {
  type: 'submenu',
  id: 'insert.image',
  label: message('Image'),
  icon: <ImageIcon size="sm" />,
  edits: true,
  items: IMAGE_SOURCE_NODES,
};

const DRAWING_MENU: MenuNode = {
  type: 'submenu',
  id: 'insert.drawing',
  label: message('Drawing'),
  icon: <PenToolIcon size="sm" />,
  edits: true,
  items: [shapesNode('insert'), cmd('media.text-box'), textArtNode('insert')],
};

const OBJECT_MENU: MenuNode = {
  type: 'submenu',
  id: 'media.object',
  label: message('Drawing'),
  icon: <ShapeIcon size="sm" />,
  edits: true,
  useEnabled: () => !!useCellDrawing(),
  items: [
    REPLACE_IMAGE_NODE,
    CROP_NODE,
    cmd('media.actual-size'),
    sep,
    ARRANGE_NODE,
    ALIGN_NODE,
    ROTATE_NODE,
    MERGE_NODE,
    sep,
    cmd('media.convert-to-shapes'),
    cmd('media.edit-points'),
    cmd('media.edit-object'),
    sep,
    cmd('media.settings'),
  ],
};

export const insertDomain: SheetsDomain = {
  commands: INSERT_COMMANDS,
  subscriptions: [{name: 'asc_onEndAddShape'}, {name: 'asc_ChangeCropState', coalesce: true}],
  panels: PANELS,
  menus: {
    insert: [IMAGE_MENU, DRAWING_MENU, cmd('insert.symbol')],
    format: [sep, OBJECT_MENU],
  },
  preload: () => {
    preloadMediaGalleries();
    preloadDrawingDialogs();
    Object.values(PANELS).forEach(panel => panel.preload());
  },
};
