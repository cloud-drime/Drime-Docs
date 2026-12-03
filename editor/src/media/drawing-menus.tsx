import type {ReactNode} from 'react';
import {AlignHorizontalCenterIcon, BringToFrontIcon, CircleSquareIcon, CropIcon, ImageIcon, MergeShapesIcon, RotateRightIcon, TextArtIcon} from '@drime-docs/icons';
import {message} from '../i18n';
import {cmd, type MenuNode, sep} from '../commands/command';
import {useCommandRunner} from '../commands/command-context';
import {ShapesGallery, TextArtGallery} from './lazy-galleries';

type PickCommand = (commandId: string, value: unknown) => void;

function GalleryPick({close, render}: {close: () => void; render: (pick: PickCommand) => ReactNode}) {
  const run = useCommandRunner();
  return (
    <>
      {render((commandId, value) => {
        close();
        run(commandId, value);
      })}
    </>
  );
}

export const galleryNode = (id: string, render: (pick: PickCommand) => ReactNode): MenuNode => ({
  type: 'custom',
  id,
  render: close => <GalleryPick close={close} render={render} />,
});

export const shapesNode = (prefix: string): MenuNode => ({
  type: 'submenu',
  id: `${prefix}.shapes`,
  label: message('Shapes'),
  icon: <CircleSquareIcon size="sm" />,
  edits: true,
  items: [galleryNode(`${prefix}.shapes-gallery`, pick => <ShapesGallery onPick={type => pick('media.insert-shape', type)} />)],
});

export const textArtNode = (prefix: string): MenuNode => ({
  type: 'submenu',
  id: `${prefix}.text-art`,
  label: message('Text art'),
  icon: <TextArtIcon size="sm" />,
  edits: true,
  items: [galleryNode(`${prefix}.text-art-gallery`, pick => <TextArtGallery onPick={index => pick('media.insert-text-art', index)} />)],
});

export const IMAGE_SOURCE_NODES: MenuNode[] = [cmd('media.image-from-device'), cmd('media.image-from-url'), cmd('media.image-from-storage')];

export const REPLACE_IMAGE_NODE: MenuNode = {
  type: 'submenu',
  id: 'media.replace-image',
  label: message('Replace image'),
  icon: <ImageIcon size="sm" />,
  items: [cmd('media.replace-from-device'), cmd('media.replace-from-url'), cmd('media.replace-from-storage')],
};

export const CROP_NODE: MenuNode = {
  type: 'submenu',
  id: 'media.crop-menu',
  label: message('Crop'),
  icon: <CropIcon size="sm" />,
  items: [cmd('media.crop'), cmd('media.crop-fill'), cmd('media.crop-fit'), cmd('media.reset-crop')],
};

export const ARRANGE_NODE: MenuNode = {
  type: 'submenu',
  id: 'media.arrange-menu',
  label: message('Arrange'),
  icon: <BringToFrontIcon size="sm" />,
  items: [cmd('media.bring-to-front'), cmd('media.bring-forward'), cmd('media.send-backward'), cmd('media.send-to-back'), sep, cmd('media.group'), cmd('media.ungroup')],
};

export const ALIGN_NODE: MenuNode = {
  type: 'submenu',
  id: 'media.align-menu',
  label: message('Align'),
  icon: <AlignHorizontalCenterIcon size="sm" />,
  items: [
    cmd('media.align-left'),
    cmd('media.align-center'),
    cmd('media.align-right'),
    sep,
    cmd('media.align-top'),
    cmd('media.align-middle'),
    cmd('media.align-bottom'),
    sep,
    cmd('media.distribute-horizontal'),
    cmd('media.distribute-vertical'),
  ],
};

export const ROTATE_NODE: MenuNode = {
  type: 'submenu',
  id: 'media.rotate-menu',
  label: message('Rotate'),
  icon: <RotateRightIcon size="sm" />,
  items: [cmd('media.rotate-right'), cmd('media.rotate-left'), sep, cmd('media.flip-horizontal'), cmd('media.flip-vertical')],
};

export const MERGE_NODE: MenuNode = {
  type: 'submenu',
  id: 'media.merge-menu',
  label: message('Merge shapes'),
  icon: <MergeShapesIcon size="sm" />,
  items: [cmd('media.merge-union'), cmd('media.merge-combine'), cmd('media.merge-fragment'), cmd('media.merge-intersect'), cmd('media.merge-subtract')],
};
