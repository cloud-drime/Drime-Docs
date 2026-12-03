import {useEffect} from 'react';
import {CopyIcon, DocumentFileIcon, DocumentIcon, DownloadIcon, ImageIcon, MoreCircleIcon, PaperPlusIcon, PresentationFileIcon, ShareSquareIcon, SpreadsheetFileIcon, SwapIcon, UploadIcon} from '@drime-docs/icons';
import {message, type MessageDescriptor} from '../../../i18n';
import {toast} from '../../../ui';
import {cmd, type CommandContext, type MenuNode, type OfficeCommand, sep} from '../../../commands/command';
import type {EngineDocumentType} from '../../../host';
import {useEngine} from '../../../engine/engine-context';
import {lazyModule} from '../../../shell/deferred';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {currentFile} from '../../../shell/file/engine-io';
import {attachFileLifecycle, type FileEvent} from '../../../shell/file/lifecycle';
import {copyFileToStorage, createFile, downloadFile, printFromEngine} from '../../../shell/file/transfer';
import type {NewFileDialogProps} from '../../../shell/file/new-file-dialog';
import {ABOUT_COMMAND, HELP_COMMAND, OPEN_FILE_COMMAND, preloadSharedFileDialogs, printCommand, RENAME_FILE_COMMAND, templateGalleryCommand, useSessionPermission, VERSION_HISTORY_COMMAND} from '../../../shell/file/commands';
import {useSaveState} from '../../../shell/save-status';
import type {SlidesDomain} from '../domain';

const newFileDialog = lazyModule(() => import('../../../shell/file/new-file-dialog').then(module => module.NewFileDialog));

interface SlideFormat {
  id: string;
  label: MessageDescriptor;
  extension: string;
  group: 'main' | 'more' | 'images';
}

const FORMATS: SlideFormat[] = [
  {id: 'PPTX', label: message('PowerPoint presentation (.pptx)'), extension: '.pptx', group: 'main'},
  {id: 'PDF', label: message('PDF (.pdf)'), extension: '.pdf', group: 'main'},
  {id: 'ODP', label: message('OpenDocument presentation (.odp)'), extension: '.odp', group: 'main'},
  {id: 'POTX', label: message('PowerPoint template (.potx)'), extension: '.potx', group: 'more'},
  {id: 'PPSX', label: message('PowerPoint show (.ppsx)'), extension: '.ppsx', group: 'more'},
  {id: 'OTP', label: message('OpenDocument template (.otp)'), extension: '.otp', group: 'more'},
  {id: 'PDFA', label: message('PDF for long-term archiving (PDF/A)'), extension: '.pdf', group: 'more'},
  {id: 'PNG', label: message('PNG images (.png)'), extension: '.zip', group: 'images'},
  {id: 'JPG', label: message('JPEG images (.jpg)'), extension: '.zip', group: 'images'},
];

const icons = {
  format: <DocumentIcon size="sm" />,
  image: <ImageIcon size="sm" />,
  download: <DownloadIcon size="sm" />,
};

const NEW_NAMES: Record<EngineDocumentType, {title: MessageDescriptor; name: MessageDescriptor}> = {
  slide: {title: message('New presentation'), name: message('Untitled presentation')},
  word: {title: message('New document'), name: message('Untitled document')},
  cell: {title: message('New spreadsheet'), name: message('Untitled spreadsheet')},
};

async function runNew({engine}: CommandContext, type: EngineDocumentType) {
  const name = await openEngineDialog<NewFileDialogProps, string>(engine, await newFileDialog(), {title: NEW_NAMES[type].title, defaultName: NEW_NAMES[type].name});
  if (!name) return;
  await createFile(engine, name, type).catch(() => toast.danger(message('Could not create the file')));
}

function newCommand(id: string, label: MessageDescriptor, icon: JSX.Element, type: EngineDocumentType): OfficeCommand {
  return {id, label, icon, upstream: 'LeftMenu.onCreateNew', run: context => runNew(context, type)};
}

const COMMANDS: OfficeCommand[] = [
  newCommand('file.new-presentation', message('Presentation'), <PresentationFileIcon size="sm" />, 'slide'),
  newCommand('file.new-document', message('Document'), <DocumentFileIcon size="sm" />, 'word'),
  newCommand('file.new-sheet', message('Spreadsheet'), <SpreadsheetFileIcon size="sm" />, 'cell'),
  templateGalleryCommand('slide'),
  {...OPEN_FILE_COMMAND, shortcut: {key: 'O', mod: true}},
  {
    id: 'file.copy',
    label: message('Make a copy'),
    icon: <CopyIcon size="sm" />,
    upstream: 'LeftMenu.saveAsInWopi',
    useCommandState: () => ({enabled: useSessionPermission('download')}),
    run: async ({engine}) => {
      const file = await currentFile(engine);
      if (engine.host.ui?.openMoveDialog) await engine.host.ui.openMoveDialog(file, 'copy');
      else await copyFileToStorage(engine, {format: 'PPTX'}, '.pptx');
    },
  },
  {
    id: 'file.share',
    label: message('Share'),
    icon: <ShareSquareIcon size="sm" />,
    useCommandState: () => ({enabled: !!useEngine().host.ui?.openShareDialog}),
    run: async ({engine}) => engine.host.ui?.openShareDialog?.(await currentFile(engine)),
  },
  {
    id: 'file.download',
    label: message('Download'),
    icon: icons.download,
    upstream: 'LeftMenu.clickSaveAsFormat',
    useCommandState: () => ({enabled: useSessionPermission('download')}),
    run: ({engine}, id: string) => {
      const format = FORMATS.find(item => item.id === (id ?? 'PPTX')) ?? FORMATS[0];
      return downloadFile(engine, {format: format.id}, format.extension);
    },
  },
  {
    id: 'file.save',
    label: message('Save'),
    icon: <UploadIcon size="sm" />,
    edits: true,
    shortcut: {key: 'S', mod: true},
    upstream: 'Toolbar.tryToSave',
    useCommandState: () => ({enabled: !useSaveState().disconnected}),
    run: ({engine}) =>
      engine.client.host('fileSave', false).catch(error => {
        engine.store.set('docs:save-failed', true);
        throw error;
      }),
  },
  printCommand(({engine}) => printFromEngine(engine)),
  RENAME_FILE_COMMAND,
  {
    id: 'file.move',
    label: message('Move'),
    icon: <SwapIcon size="sm" />,
    useCommandState: () => ({enabled: !!useEngine().host.ui?.openMoveDialog}),
    run: async ({engine}) => engine.host.ui?.openMoveDialog?.(await currentFile(engine), 'move'),
  },
  {...VERSION_HISTORY_COMMAND, useCommandState: () => ({enabled: !!useEngine().host.versions})},
  {...HELP_COMMAND, useCommandState: () => ({enabled: !!useEngine().host.helpUrl})},
  ABOUT_COMMAND,
];

const formatNode = (format: SlideFormat): MenuNode => cmd('file.download', {value: format.id, label: format.label, icon: format.group === 'images' ? icons.image : icons.format});

const DOWNLOAD: MenuNode = {
  type: 'submenu',
  id: 'file.download',
  label: message('Download'),
  icon: icons.download,
  items: [
    ...FORMATS.filter(format => format.group === 'main').map(formatNode),
    sep,
    {
      type: 'submenu',
      id: 'file.download-more',
      label: message('More formats'),
      icon: <MoreCircleIcon size="sm" />,
      items: [...FORMATS.filter(format => format.group === 'more').map(formatNode), sep, ...FORMATS.filter(format => format.group === 'images').map(formatNode)],
    },
  ],
};

const NEW: MenuNode = {
  type: 'submenu',
  id: 'file.new',
  label: message('New'),
  icon: <PaperPlusIcon size="sm" />,
  items: [cmd('file.new-presentation'), cmd('file.new-document'), cmd('file.new-sheet'), sep, cmd('file.new-from-template')],
};

const SILENT = new Set(['ConvertationOpenLimitError']);

function presentError(event: FileEvent) {
  const name = String(event.name);
  if (SILENT.has(name)) return;
  if (name === 'CoAuthoringDisconnect') toast.danger(message('The connection to the server was lost. Your changes will be saved once it comes back.'), {duration: 15000});
  else if (name === 'UplImageSize' || name === 'UplImageExt' || name === 'UplImageUrl') return;
  else if (name === 'ConvertationPassword') toast.danger(message('This file is password-protected and could not be opened.'), {duration: 15000});
  else if (name === 'MaxChangesSize') toast.danger(message('This change was undone: the document holds too many unsaved changes. Close it and open it again to keep editing.'), {duration: 15000});
  else if (event.critical) toast.danger(message('Something went wrong with this presentation (:value)', {values: {value: name}}), {duration: 15000});
}

function FileRuntime() {
  const engine = useEngine();
  useEffect(
    () =>
      attachFileLifecycle(engine, {
        ready: () => {},
        error: presentError,
        print: () => void printFromEngine(engine),
      }),
    [engine],
  );
  return null;
}

export const fileDomain: SlidesDomain = {
  commands: COMMANDS,
  subscriptions: [{name: 'asc_onCoAuthoringDisconnect'}, {name: 'asc_onPrint'}],
  runtime: FileRuntime,
  menus: {
    file: [NEW, cmd('file.open'), cmd('file.copy'), sep, cmd('file.share'), DOWNLOAD, sep, cmd('file.rename'), cmd('file.move'), sep, cmd('file.history'), cmd('file.save'), sep, cmd('file.print')],
    help: [cmd('file.help'), cmd('file.about')],
  },
  preload: () => {
    preloadSharedFileDialogs();
    newFileDialog.preload();
  },
};
