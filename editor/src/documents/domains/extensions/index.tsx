import {CurlyBracketsIcon, PlayIcon} from '@drime-docs/icons';
import {message} from '../../../i18n';
import type {MenuNode, OfficeCommand} from '../../../commands/command';
import type {DocsDomain} from '../domain';
import {RunMacroRows} from './run-macro-rows';
import {consentDialog, macrosDialog, openMacros} from './run';

const EXTENSIONS_COMMANDS: OfficeCommand[] = [
  {
    id: 'extensions.macros',
    label: message('Macros…'),
    icon: <CurlyBracketsIcon size="sm" />,
    edits: true,
    upstream: 'ViewTab.onClickMacros',
    run: ({engine}) => openMacros(engine),
  },
  {
    id: 'extensions.run-macro',
    label: message('Run macro'),
    icon: <PlayIcon size="sm" />,
    edits: true,
    upstream: 'asc_runMacros',
    run: ({engine}) => openMacros(engine),
  },
];

const EXTENSIONS_MENU: MenuNode[] = [
  {type: 'command', id: 'extensions.macros'},
  {
    type: 'submenu',
    id: 'extensions.run-macro',
    label: message('Run macro'),
    icon: <PlayIcon size="sm" />,
    edits: true,
    items: [{type: 'custom', id: 'extensions.run-macro-rows', render: close => <RunMacroRows close={close} />}],
  },
];

export const extensionsDomain: DocsDomain = {
  commands: EXTENSIONS_COMMANDS,
  subscriptions: [],
  menus: {extensions: EXTENSIONS_MENU},
  preload: () => {
    macrosDialog.preload();
    consentDialog.preload();
  },
};
