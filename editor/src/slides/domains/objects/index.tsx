import {cmd, sep} from '../../../commands/command';
import type {SlidesDomain} from '../domain';
import {OBJECT_COMMANDS, preloadObjectDialogs} from './commands';
import {FormatOptionsPanel, LazyColorPicker, ShapePickerBody, TextArtPanel} from './lazy';
import {ALIGN_NODE, ARRANGE_NODES, BORDERS_NODE, CENTER_NODE, DISTRIBUTE_NODE, IMAGE_NODE, MERGE_NODE, ORDER_NODE, ROTATE_NODE, TEXT_FIT_NODE} from './object-menus';
import {OBJECT_TOOLS} from './object-tools';

export const objectsDomain: SlidesDomain = {
  commands: OBJECT_COMMANDS,
  subscriptions: [{name: 'asc_ChangeCropState', coalesce: true}],
  tools: OBJECT_TOOLS,
  panels: {'format-options': FormatOptionsPanel, textart: TextArtPanel},
  menus: {
    arrange: [...ARRANGE_NODES, MERGE_NODE],
    format: [sep, IMAGE_NODE, BORDERS_NODE, TEXT_FIT_NODE, sep, cmd('object.format-options')],
    object: [
      cmd('home.cut'),
      cmd('home.copy'),
      cmd('home.paste'),
      cmd('home.delete'),
      sep,
      cmd('object.alt-text'),
      sep,
      ORDER_NODE,
      ALIGN_NODE,
      ROTATE_NODE,
      CENTER_NODE,
      DISTRIBUTE_NODE,
      cmd('media.group'),
      cmd('media.ungroup'),
      sep,
      cmd('review.add-comment'),
      cmd('insert.link'),
      sep,
      cmd('object.animate'),
      cmd('object.format-options'),
    ],
  },
  preload: () => {
    LazyColorPicker.preload();
    ShapePickerBody.preload();
    FormatOptionsPanel.preload();
    TextArtPanel.preload();
    preloadObjectDialogs();
  },
};
