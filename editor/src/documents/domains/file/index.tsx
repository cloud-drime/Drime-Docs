import {message} from '../../../i18n';
import {cmd, type MenuNode, sep} from '../../../commands/command';
import type {DocsDomain} from '../domain';
import {brandedLabel} from '../../../shell/file/brand';
import {FILE_COMMANDS, preloadFileDialogs} from './commands';
import {EXPORT_FORMATS, ExportFormat} from './formats';
import {icons} from './icons';
import {preloadRuntimeDialogs} from './runtime';

const MAIN_FORMATS: ExportFormat['id'][] = ['DOCX', 'ODT', 'RTF', 'PDF', 'TXT', 'HTML', 'EPUB', 'MD'];

function formatNode(commandId: string, format: ExportFormat): MenuNode {
  return cmd(commandId, {value: format.id, label: format.label, icon: format.group === 'images' ? icons.image : icons.document});
}

function formatNodes(commandId: string): MenuNode[] {
  const main = MAIN_FORMATS.map(id => EXPORT_FORMATS.find(format => format.id === id)!).map(format => formatNode(commandId, format));
  const more: MenuNode[] = [];
  for (const group of ['documents', 'templates', 'text', 'images'] as ExportFormat['group'][]) {
    const rows = EXPORT_FORMATS.filter(format => format.group === group && !MAIN_FORMATS.includes(format.id));
    if (!rows.length) continue;
    if (more.length) more.push(sep);
    rows.forEach(format => more.push(formatNode(commandId, format)));
  }
  return [...main, sep, {type: 'submenu', id: `${commandId}-more`, label: message('More formats'), icon: icons.more, items: more}];
}

export const fileDomain: DocsDomain = {
  commands: FILE_COMMANDS,
  subscriptions: [
    {name: 'asc_onDocInfo'},
    {name: 'asc_onGetDocInfoStart'},
    {name: 'asc_onGetDocInfoStop'},
    {name: 'asc_onGetDocInfoEnd'},
    {name: 'asc_onLockCore', coalesce: true},
    {name: 'asc_onDocumentPassword', coalesce: true},
    {name: 'asc_onCoAuthoringDisconnect'},
    {name: 'asc_onPrint'},
  ],
  menus: {
    file: [
      cmd('file.new'),
      cmd('file.new-from-template'),
      cmd('file.open'),
      sep,
      cmd('file.save'),
      {type: 'submenu', id: 'file.download-as', label: message('Download'), icon: icons.download, items: formatNodes('file.download')},
      {type: 'submenu', id: 'file.save-copy-as', label: brandedLabel(message('Save a copy in :storage')), icon: icons.copy, items: formatNodes('file.save-copy')},
      cmd('file.print'),
      sep,
      cmd('file.rename'),
      cmd('file.info'),
      cmd('file.history'),
      {
        type: 'submenu',
        id: 'file.protect',
        label: message('Protect'),
        icon: icons.lock,
        items: [cmd('file.protect-password'), cmd('file.protect-remove-password'), sep, cmd('file.protect-document')],
      },
    ],
    tools: [cmd('file.autocorrect'), cmd('file.settings')],
    help: [cmd('file.help'), cmd('file.shortcuts'), sep, cmd('file.about')],
  },
  preload: () => {
    preloadFileDialogs();
    preloadRuntimeDialogs();
  },
};
