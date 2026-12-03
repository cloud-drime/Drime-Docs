import {
  AlignHorizontalCenterIcon,
  BringToFrontIcon,
  CenterOnSlideIcon,
  DistributeHorizontalIcon,
  ImageIcon,
  MergeShapesIcon,
  PenIcon,
  RotateRightIcon,
  TextAlignIcon,
  TextHorizontalIcon,
  TextRotateDownIcon,
  TextRotateUpIcon,
  VerticalAlignBottomIcon,
  VerticalAlignMiddleIcon,
  VerticalAlignTopIcon,
} from '@drime-docs/icons';
import {message, Trans} from '../../../i18n';
import {cmd, type MenuNode, sep} from '../../../commands/command';
import {useCommandRunner} from '../../../commands/command-context';
import {LINE_BEGIN} from '../../../media/constants';
import {ArrowheadGlyph, LineDashIcon, LineWeightIcon} from './icons';
import {LazyColorPicker as ColorPicker} from './lazy';
import {useSlideObject} from './selection';

const useObject = () => useSlideObject(object => !!object && !object.locked);
const usePicture = () => useSlideObject(object => object?.kind === 'image');
const useLine = () => useSlideObject(object => !!object?.line);
const useShapeText = () => useSlideObject(object => object?.kind === 'shape' && !object.line);

export const ORDER_NODE: MenuNode = {
  type: 'submenu',
  id: 'object.order',
  label: message('Order'),
  icon: <BringToFrontIcon size="sm" />,
  edits: true,
  useEnabled: useObject,
  items: [cmd('media.bring-to-front'), cmd('media.bring-forward'), cmd('media.send-backward'), cmd('media.send-to-back')],
};

export const ALIGN_NODE: MenuNode = {
  type: 'submenu',
  id: 'object.align',
  label: message('Align'),
  icon: <AlignHorizontalCenterIcon size="sm" />,
  edits: true,
  useEnabled: useObject,
  items: [cmd('media.align-left'), cmd('media.align-center'), cmd('media.align-right'), sep, cmd('media.align-top'), cmd('media.align-middle'), cmd('media.align-bottom')],
};

export const DISTRIBUTE_NODE: MenuNode = {
  type: 'submenu',
  id: 'object.distribute',
  label: message('Distribute'),
  icon: <DistributeHorizontalIcon size="sm" />,
  edits: true,
  useEnabled: useObject,
  items: [cmd('media.distribute-horizontal', {label: message('Horizontally')}), cmd('media.distribute-vertical', {label: message('Vertically')})],
};

export const CENTER_NODE: MenuNode = {
  type: 'submenu',
  id: 'object.center',
  label: message('Center on slide'),
  icon: <CenterOnSlideIcon size="sm" />,
  edits: true,
  useEnabled: useObject,
  items: [cmd('object.center-horizontal'), cmd('object.center-vertical'), sep, cmd('object.center-both', {label: message('Both')})],
};

export const ROTATE_NODE: MenuNode = {
  type: 'submenu',
  id: 'object.rotate',
  label: message('Rotate'),
  icon: <RotateRightIcon size="sm" />,
  edits: true,
  useEnabled: useObject,
  items: [cmd('media.rotate-right'), cmd('media.rotate-left'), sep, cmd('media.flip-horizontal'), cmd('media.flip-vertical')],
};

export const MERGE_NODE: MenuNode = {
  type: 'submenu',
  id: 'object.merge',
  label: message('Merge shapes'),
  icon: <MergeShapesIcon size="sm" />,
  edits: true,
  useEnabled: () => useSlideObject(object => object?.kind === 'shape'),
  items: [cmd('media.merge-union'), cmd('media.merge-combine'), cmd('media.merge-fragment'), cmd('media.merge-intersect'), cmd('media.merge-subtract')],
};

export const IMAGE_NODE: MenuNode = {
  type: 'submenu',
  id: 'object.image',
  label: message('Image'),
  icon: <ImageIcon size="sm" />,
  edits: true,
  useEnabled: usePicture,
  items: [
    cmd('media.crop'),
    cmd('media.crop-fill'),
    cmd('media.crop-fit'),
    cmd('media.reset-crop'),
    sep,
    {type: 'submenu', id: 'object.replace-image-menu', label: message('Replace image'), icon: <ImageIcon size="sm" />, items: [cmd('media.replace-from-device'), cmd('media.replace-from-url'), cmd('media.replace-from-storage')]},
    cmd('media.actual-size'),
    sep,
    cmd('object.alt-text'),
  ],
};

export const ARRANGE_NODES: MenuNode[] = [ORDER_NODE, ALIGN_NODE, DISTRIBUTE_NODE, CENTER_NODE, ROTATE_NODE, sep, cmd('media.group'), cmd('media.ungroup')];

const WEIGHTS = [0.5, 1, 1.5, 2.25, 3, 4.5, 6];
const DASH_ITEMS: [number, ReturnType<typeof message>][] = [
  [6, message('Solid')],
  [10, message('Round dot')],
  [7, message('Square dot')],
  [0, message('Dash')],
  [1, message('Dash dot')],
  [3, message('Long dash')],
  [4, message('Long dash dot')],
  [5, message('Long dash dot dot')],
];
const HEADS: [number, ReturnType<typeof message>][] = [
  [LINE_BEGIN.None, message('None')],
  [LINE_BEGIN.Arrow, message('Open arrow')],
  [LINE_BEGIN.Triangle, message('Arrow')],
  [LINE_BEGIN.Stealth, message('Stealth arrow')],
  [LINE_BEGIN.Diamond, message('Diamond')],
  [LINE_BEGIN.Oval, message('Round')],
];

function BorderColor({close}: {close: () => void}) {
  const run = useCommandRunner();
  return <ColorPicker value={null} empty={[{kind: 'none', label: <Trans message="No border" />, onPick: () => run('object.line-color', null)}]} onChange={hex => run('object.line-color', hex)} onDone={close} />;
}

export const BORDERS_NODE: MenuNode = {
  type: 'submenu',
  id: 'object.borders',
  label: message('Borders and lines'),
  icon: <PenIcon size="sm" />,
  edits: true,
  useEnabled: () => useSlideObject(object => object?.kind === 'shape' || object?.kind === 'image'),
  items: [
    {type: 'submenu', id: 'object.border-color-menu', label: message('Border color'), icon: <PenIcon size="sm" />, items: [{type: 'custom', id: 'object.border-color-picker', render: close => <BorderColor close={close} />}]},
    {
      type: 'submenu',
      id: 'object.border-weight-menu',
      label: message('Border weight'),
      icon: <LineWeightIcon size="sm" />,
      items: WEIGHTS.map(pt => cmd('object.line-weight', {value: pt, label: message(':size pt', {values: {size: pt}})})),
    },
    {
      type: 'submenu',
      id: 'object.border-dash-menu',
      label: message('Border dash'),
      icon: <LineDashIcon size="sm" />,
      items: DASH_ITEMS.map(([value, label]) => cmd('object.line-dash', {value, label})),
    },
    sep,
    {
      type: 'submenu',
      id: 'object.line-start-menu',
      label: message('Line start'),
      icon: <ArrowheadGlyph style={LINE_BEGIN.Triangle} side="start" width={24} />,
      useEnabled: useLine,
      items: HEADS.map(([value, label]) => cmd('object.arrow-start', {value, label, icon: <ArrowheadGlyph style={value} side="start" width={24} />})),
    },
    {
      type: 'submenu',
      id: 'object.line-end-menu',
      label: message('Line end'),
      icon: <ArrowheadGlyph style={LINE_BEGIN.Triangle} side="end" width={24} />,
      useEnabled: useLine,
      items: HEADS.map(([value, label]) => cmd('object.arrow-end', {value, label, icon: <ArrowheadGlyph style={value} side="end" width={24} />})),
    },
  ],
};

export const TEXT_FIT_NODE: MenuNode = {
  type: 'submenu',
  id: 'object.text-box-menu',
  label: message('Text in shape'),
  icon: <TextAlignIcon size="sm" />,
  edits: true,
  useEnabled: useShapeText,
  items: [
    cmd('object.text-align-vertical', {value: 4, label: message('Align top'), icon: <VerticalAlignTopIcon size="sm" />}),
    cmd('object.text-align-vertical', {value: 1, label: message('Align middle'), icon: <VerticalAlignMiddleIcon size="sm" />}),
    cmd('object.text-align-vertical', {value: 0, label: message('Align bottom'), icon: <VerticalAlignBottomIcon size="sm" />}),
    sep,
    cmd('object.text-direction', {value: 1, label: message('Horizontal text'), icon: <TextHorizontalIcon size="sm" />}),
    cmd('object.text-direction', {value: 3, label: message('Rotate text down'), icon: <TextRotateDownIcon size="sm" />}),
    cmd('object.text-direction', {value: 4, label: message('Rotate text up'), icon: <TextRotateUpIcon size="sm" />}),
  ],
};
