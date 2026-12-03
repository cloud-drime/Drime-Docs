import {EmojiIcon} from '@drime-docs/icons';
import {message} from '../../../i18n';
import type {OfficeCommand} from '../../../commands/command';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {lazyModule} from '../../../shell/deferred';
import {textLocked, useHomeState} from '../home/home-state';
import type {DocsDomain} from '../domain';

const emojiDialog = lazyModule(() => import('./emoji-dialog').then(module => module.EmojiDialog));

const EMOJI_COMMANDS: OfficeCommand[] = [
  {
    id: 'emoji.insert',
    label: message('Emoji'),
    icon: <EmojiIcon size="sm" />,
    edits: true,
    useCommandState: () => ({enabled: !useHomeState(textLocked)}),
    run: async ({engine}) => void openEngineDialog(engine, await emojiDialog(), {}),
  },
];

export const emojiDomain: DocsDomain = {
  commands: EMOJI_COMMANDS,
  subscriptions: [],
  preload() {
    emojiDialog.preload();
  },
};
