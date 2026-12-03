import {TextFormatIcon} from '@drime-docs/icons';
import {message} from '../../../i18n';
import type {OfficeCommand} from '../../../commands/command';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {lazyModule} from '../../../shell/deferred';
import type {DocsDomain} from '../domain';

const rulesDialog = lazyModule(() => import('./auto-format-dialog').then(module => module.AutoFormatDialog));

const AUTO_FORMAT_COMMANDS: OfficeCommand[] = [
  {
    id: 'auto-format.rules',
    label: message('Automatic formatting…'),
    icon: <TextFormatIcon size="sm" />,
    edits: true,
    run: async ({engine}) => void openEngineDialog(engine, await rulesDialog(), {}),
  },
];

export const autoFormatDomain: DocsDomain = {
  commands: AUTO_FORMAT_COMMANDS,
  subscriptions: [],
  preload() {
    rulesDialog.preload();
  },
};
