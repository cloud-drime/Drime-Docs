import {message} from '../../../i18n';
import {cmd, type MenuNode, sep} from '../../../commands/command';
import type {SheetsDomain} from '../domain';
import {lazyComponent} from '../../../shell/deferred';
import {FILE_COMMANDS, fileIcons, preloadFileDialogs} from './commands';
import {SHEET_FORMATS, type SheetFormat} from './formats';
import {FileRuntime} from './runtime';

const FindPanel = lazyComponent(() => import('./find-panel').then(module => module.FindPanel));

function formatNode(format: SheetFormat): MenuNode {
  return cmd('file.download', {value: format.id, label: format.label, icon: format.group === 'images' ? fileIcons.image : fileIcons.format});
}

const main = SHEET_FORMATS.filter(format => format.group === 'main').map(formatNode);
const more = SHEET_FORMATS.filter(format => format.group === 'more' && !format.onlyFor).map(formatNode);
const images = SHEET_FORMATS.filter(format => format.group === 'images').map(formatNode);

const DOWNLOAD: MenuNode = {
  type: 'submenu',
  id: 'file.download',
  label: message('Download'),
  icon: fileIcons.download,
  items: [...main, sep, {type: 'submenu', id: 'file.download-more', label: message('More formats'), icon: fileIcons.more, items: [...more, sep, ...images]}],
};

const NEW: MenuNode = {
  type: 'submenu',
  id: 'file.new',
  label: message('New'),
  icon: fileIcons.newFile,
  items: [cmd('file.new-sheet'), cmd('file.new-document'), sep, cmd('file.new-from-template')],
};

export const fileDomain: SheetsDomain = {
  commands: FILE_COMMANDS,
  subscriptions: [
    {name: 'asc_onCoAuthoringDisconnect'},
    {name: 'asc_onPrint'},
    {name: 'asc_onLockCore', coalesce: true},
    {name: 'asc_onSetSearchCurrent', coalesce: true},
    {name: 'asc_onStartTextAroundSearch'},
    {name: 'asc_onGetTextAroundSearchPack'},
    {name: 'asc_onRemoveTextAroundSearch'},
  ],
  runtime: FileRuntime,
  panels: {find: FindPanel},
  menus: {
    file: [
      NEW,
      cmd('file.open'),
      cmd('file.copy'),
      sep,
      cmd('file.share'),
      DOWNLOAD,
      sep,
      cmd('file.rename'),
      cmd('file.move'),
      sep,
      cmd('file.history'),
      cmd('file.save'),
      sep,
      cmd('file.info'),
      cmd('file.settings'),
      sep,
      cmd('file.print'),
    ],
    edit: [cmd('file.find')],
    help: [cmd('file.help'), cmd('file.shortcuts'), cmd('file.about')],
  },
  preload: () => {
    preloadFileDialogs();
    FindPanel.preload();
  },
};
