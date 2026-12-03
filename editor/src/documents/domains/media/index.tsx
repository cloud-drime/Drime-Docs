import {ChartIcon, DiagramIcon, EquationIcon, ImageIcon, WrapSquareIcon} from '@drime-docs/icons';
import {message} from '../../../i18n';
import type {DocsDomain} from '../domain';
import {cmd, type MenuNode, sep} from '../../../commands/command';
import {lazyComponent} from '../../../shell/deferred';
import {preloadDrawingDialogs} from '../../../media/drawing-commands';
import {
  ALIGN_NODE,
  ARRANGE_NODE,
  CROP_NODE,
  galleryNode,
  IMAGE_SOURCE_NODES,
  MERGE_NODE,
  REPLACE_IMAGE_NODE,
  ROTATE_NODE,
  shapesNode,
  textArtNode,
} from '../../../media/drawing-menus';
import {drawingPanels} from '../../../media/drawing-panels';
import {advancedDialog, MEDIA_COMMANDS} from './commands';
import {preloadVideoDialog} from '../../../media/video';
import {useSelectedDrawing} from './lib/selection';
import {DOC_DRAWINGS} from './lib/drawings';
import {ChartsGallery, EquationGroupGallery, preloadGalleries, SmartArtGallery} from './parts/lazy-galleries';
import {EQUATION_GROUPS} from './lib/equation-groups';
import {SMART_ART_SECTIONS} from './smart-art-sections.generated';

export const MEDIA_IMAGE_SOURCES = IMAGE_SOURCE_NODES;

const PANELS = {
  ...drawingPanels(DOC_DRAWINGS),
  chart: lazyComponent(() => import('./panels/chart-panel').then(module => module.ChartPanel)),
  equation: lazyComponent(() => import('./panels/equation-panel').then(module => module.EquationPanel)),
};

const CHARTS_NODE: MenuNode = {
  type: 'submenu',
  id: 'media.charts',
  label: message('Chart'),
  icon: <ChartIcon size="sm" />,
  edits: true,
  items: [galleryNode('media.charts-gallery', pick => <ChartsGallery onPick={type => pick('media.insert-chart', type)} />)],
};

const SMART_ART_NODE: MenuNode = {
  type: 'submenu',
  id: 'media.smart-art',
  label: message('Smart diagram'),
  icon: <DiagramIcon size="sm" />,
  edits: true,
  items: SMART_ART_SECTIONS.map(group => ({
    type: 'submenu' as const,
    id: `media.smart-art-${group.section}`,
    label: group.caption,
    edits: true,
    items: [galleryNode(`media.smart-art-gallery-${group.section}`, pick => <SmartArtGallery section={group.section} onPick={type => pick('media.insert-smart-art', type)} />)],
  })),
};

const EQUATION_NODE: MenuNode = {
  type: 'submenu',
  id: 'media.equation',
  label: message('Equation'),
  icon: <EquationIcon size="sm" />,
  edits: true,
  items: [
    cmd('media.insert-equation'),
    sep,
    ...EQUATION_GROUPS.map(group => ({
      type: 'submenu' as const,
      id: `media.equation-${group.name}`,
      label: group.label,
      edits: true,
      items: [galleryNode(`media.equation-gallery-${group.name}`, pick => <EquationGroupGallery main={group.main} onPick={id => pick('media.equation-symbol', id)} />)],
    })),
  ],
};

const INSERT_NODES: MenuNode[] = [
  {
    type: 'submenu',
    id: 'media.insert-image',
    label: message('Insert image'),
    icon: <ImageIcon size="sm" />,
    edits: true,
    items: IMAGE_SOURCE_NODES,
  },
  cmd('media.insert-video'),
  shapesNode('media'),
  cmd('media.text-box'),
  CHARTS_NODE,
  textArtNode('media'),
  SMART_ART_NODE,
  sep,
  EQUATION_NODE,
  cmd('media.insert-symbol'),
  cmd('media.insert-spreadsheet'),
  sep,
];

const FORMAT_NODE: MenuNode = {
  type: 'submenu',
  id: 'media.image-formatting',
  label: message('Image formatting'),
  icon: <ImageIcon size="sm" />,
  edits: true,
  useEnabled: () => !!useSelectedDrawing(),
  items: [
    REPLACE_IMAGE_NODE,
    CROP_NODE,
    cmd('media.actual-size'),
    cmd('media.fit-margins'),
    sep,
    {
      type: 'submenu',
      id: 'media.wrap-menu',
      label: message('Text wrapping'),
      icon: <WrapSquareIcon size="sm" />,
      items: [cmd('media.wrap-inline'), sep, cmd('media.wrap-square'), cmd('media.wrap-tight'), cmd('media.wrap-through'), cmd('media.wrap-top-bottom'), sep, cmd('media.wrap-in-front'), cmd('media.wrap-behind'), sep, cmd('media.edit-wrap-boundary')],
    },
    ARRANGE_NODE,
    ALIGN_NODE,
    ROTATE_NODE,
    MERGE_NODE,
    sep,
    cmd('media.convert-to-shapes'),
    cmd('media.edit-points'),
    cmd('media.edit-chart-data'),
    cmd('media.edit-object'),
    sep,
    cmd('media.settings'),
    cmd('media.advanced'),
  ],
};

export const mediaDomain: DocsDomain = {
  commands: MEDIA_COMMANDS,
  subscriptions: [
    {name: 'asc_onFocusObject', coalesce: true},
    {name: 'asc_ChangeCropState', coalesce: true},
    {name: 'asc_onEndAddShape'},
  ],
  panels: PANELS,
  menus: {
    insert: INSERT_NODES,
    format: [sep, FORMAT_NODE],
  },
  preload: () => {
    preloadGalleries();
    preloadDrawingDialogs();
    advancedDialog.preload();
    preloadVideoDialog();
    Object.values(PANELS).forEach(panel => panel.preload());
  },
};
