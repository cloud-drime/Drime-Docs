import {message, type MessageDescriptor} from '../../../i18n';
import {modifierNames, toast} from '../../../ui';
import type {OfficeCommand} from '../../../commands/command';
import {PasteTextIcon} from '@drime-docs/icons';
import type {DocsDomain} from '../domain';
import {ContextMenuPanel} from './context-menu-host';
import {OBJECT_COMMANDS} from './object-commands';

export {ContextMenuHost} from './context-menu-host';
export {FloatingToolbarHost} from './floating-toolbar-host';
export {ObjectTools, useObjectKind} from './object-toolbar';

const isMac = /Mac|iPhone|iPad/.test(navigator.platform);

const PASTE_PLAIN: OfficeCommand = {
  id: 'context.paste-plain',
  label: message('Paste without formatting'),
  icon: <PasteTextIcon size="sm" />,
  edits: true,
  run: async ({engine, call}) => {
    let text: string | null;
    try {
      text = await navigator.clipboard.readText();
    } catch {
      text = null;
    }
    engine.focus();
    if (text === null) {
      const trans = (descriptor: MessageDescriptor) => engine.host.translate?.(descriptor) ?? descriptor.message;
      toast(message('Your browser did not allow reading the clipboard. Paste with :key instead.', {values: {key: isMac ? '⌘V' : `${modifierNames(trans).mod}+V`}}));
      return;
    }
    if (text) await call('asc_AddText', text.replace(/\r\n?/g, '\n'));
  },
};

export const contextDomain: DocsDomain = {
  commands: [PASTE_PLAIN, ...OBJECT_COMMANDS],
  subscriptions: [],
  preload: ContextMenuPanel.preload,
};
