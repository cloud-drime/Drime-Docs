import {
  CopyIcon,
  DocumentFileIcon,
  DocumentIcon,
  DownloadIcon,
  FindReplaceIcon,
  ImageIcon,
  InfoCircleIcon,
  KeyboardIcon,
  MoreCircleIcon,
  PaperPlusIcon,
  SettingsIcon,
  ShareSquareIcon,
  SpreadsheetFileIcon,
  SwapIcon,
  UploadIcon,
} from '@drime-docs/icons';
import {message} from '../../../i18n';
import {toast} from '../../../ui';
import type {CommandContext, OfficeCommand} from '../../../commands/command';
import type {EngineDocumentType} from '../../../host';
import {type EngineHandle, useEngine} from '../../../engine/engine-context';
import {lazyModule} from '../../../shell/deferred';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {currentFile} from '../../../shell/file/engine-io';
import {copyFileToStorage, createFile, downloadFile} from '../../../shell/file/transfer';
import type {NewFileDialogProps} from '../../../shell/file/new-file-dialog';
import {
  ABOUT_COMMAND,
  HELP_COMMAND,
  OPEN_FILE_COMMAND,
  preloadSharedFileDialogs,
  printCommand,
  RENAME_FILE_COMMAND,
  templateGalleryCommand,
  useSessionPermission,
  VERSION_HISTORY_COMMAND,
} from '../../../shell/file/commands';
import {useSaveState} from '../../../shell/save-status';
import type {CsvOptions} from './dialogs/csv-dialog';
import type {PrintMode} from './dialogs/print-dialog';
import {sheetFormat, type SheetFormatId} from './formats';

const newFileDialog = lazyModule(() => import('../../../shell/file/new-file-dialog').then(module => module.NewFileDialog));
const csvDialog = lazyModule(() => import('./dialogs/csv-dialog').then(module => module.CsvDialog));
const printDialog = lazyModule(() => import('./dialogs/print-dialog').then(module => module.openPrintDialog));
const detailsDialog = lazyModule(() => import('./dialogs/details-dialog').then(module => module.SheetDetailsDialog));
const settingsDialog = lazyModule(() => import('./dialogs/settings-dialog').then(module => module.SpreadsheetSettingsDialog));
const shortcutsDialog = lazyModule(() => import('./dialogs/shortcuts-dialog').then(module => module.SheetsShortcutsDialog));

export function preloadFileDialogs() {
  preloadSharedFileDialogs();
  [newFileDialog, csvDialog, printDialog, detailsDialog, settingsDialog, shortcutsDialog].forEach(dialog => dialog.preload());
}

export async function openPrint(engine: EngineHandle, mode: PrintMode) {
  return (await printDialog())(engine, mode);
}

export const fileIcons = {
  spreadsheet: <SpreadsheetFileIcon size="sm" />,
  document: <DocumentFileIcon size="sm" />,
  format: <DocumentIcon size="sm" />,
  image: <ImageIcon size="sm" />,
  newFile: <PaperPlusIcon size="sm" />,
  download: <DownloadIcon size="sm" />,
  more: <MoreCircleIcon size="sm" />,
};

async function runNew({engine}: CommandContext, type: EngineDocumentType) {
  const name = await openEngineDialog<NewFileDialogProps, string>(engine, await newFileDialog(), {
    title: type === 'cell' ? message('New spreadsheet') : message('New document'),
    defaultName: type === 'cell' ? message('Untitled spreadsheet') : message('Untitled document'),
  });
  if (!name) return;
  await createFile(engine, name, type).catch(() => toast.danger(message('Could not create the file')));
}

async function runDownload({engine}: CommandContext, id: SheetFormatId) {
  const format = sheetFormat(id);
  if (!format) return;
  if (id === 'PDF' || id === 'PDFA') {
    await openPrint(engine, id);
    return;
  }
  if (id === 'CSV') {
    const csv = await openEngineDialog<object, CsvOptions>(engine, await csvDialog(), {});
    if (csv) await downloadFile(engine, {format: id, csv}, format.extension);
    return;
  }
  await downloadFile(engine, {format: id}, format.extension);
}

async function runCopy({engine}: CommandContext) {
  const file = await currentFile(engine);
  if (engine.host.ui?.openMoveDialog) await engine.host.ui.openMoveDialog(file, 'copy');
  else await copyFileToStorage(engine, {format: 'XLSX'}, '.xlsx');
}

export const FILE_COMMANDS: OfficeCommand[] = [
  {
    id: 'file.new-sheet',
    label: message('Spreadsheet'),
    icon: fileIcons.spreadsheet,
    upstream: 'LeftMenu.onCreateNew',
    run: context => runNew(context, 'cell'),
  },
  {
    id: 'file.new-document',
    label: message('Document'),
    icon: fileIcons.document,
    upstream: 'LeftMenu.onCreateNew',
    run: context => runNew(context, 'word'),
  },
  templateGalleryCommand('cell'),
  {...OPEN_FILE_COMMAND, shortcut: {key: 'O', mod: true}},
  {
    id: 'file.copy',
    label: message('Make a copy'),
    icon: <CopyIcon size="sm" />,
    upstream: 'LeftMenu.saveAsInWopi',
    useCommandState: () => ({enabled: useSessionPermission('download')}),
    run: context => runCopy(context),
  },
  {
    id: 'file.share',
    label: message('Share'),
    icon: <ShareSquareIcon size="sm" />,
    useCommandState: () => ({enabled: !!useEngine().host.ui?.openShareDialog}),
    run: async ({engine}) => {
      const file = await currentFile(engine);
      await engine.host.ui?.openShareDialog?.(file);
    },
  },
  {
    id: 'file.download',
    label: message('Download'),
    icon: fileIcons.download,
    upstream: 'LeftMenu.clickSaveAsFormat',
    useCommandState: () => ({enabled: useSessionPermission('download')}),
    run: (context, format: SheetFormatId) => runDownload(context, format ?? 'XLSX'),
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
  printCommand(({engine}) => openPrint(engine, 'print')),
  RENAME_FILE_COMMAND,
  {
    id: 'file.move',
    label: message('Move'),
    icon: <SwapIcon size="sm" />,
    useCommandState: () => ({enabled: !!useEngine().host.ui?.openMoveDialog}),
    run: async ({engine}) => {
      const file = await currentFile(engine);
      await engine.host.ui?.openMoveDialog?.(file, 'move');
    },
  },
  {...VERSION_HISTORY_COMMAND, useCommandState: () => ({enabled: !!useEngine().host.versions})},
  {
    id: 'file.info',
    label: message('Details'),
    icon: <InfoCircleIcon size="sm" />,
    upstream: 'FileMenuPanels.DocumentInfo',
    run: async ({engine}) => openEngineDialog(engine, await detailsDialog(), {}),
  },
  {
    id: 'file.settings',
    label: message('Settings'),
    icon: <SettingsIcon size="sm" />,
    upstream: 'FileMenuPanels.MainSettingsGeneral',
    run: async ({engine}) => openEngineDialog(engine, await settingsDialog(), {}),
  },
  {
    id: 'file.shortcuts',
    label: message('Keyboard shortcuts'),
    icon: <KeyboardIcon size="sm" />,
    upstream: 'FileMenuPanels.Help',
    run: async ({engine}) => openEngineDialog(engine, await shortcutsDialog(), {}),
  },
  {
    id: 'file.find',
    label: message('Find and replace'),
    icon: <FindReplaceIcon size="sm" />,
    shortcut: {key: 'H', mod: true},
    upstream: 'Search.onShowPanel',
    run: ({open}) => open('panel:find'),
  },
  {...HELP_COMMAND, upstream: 'LeftMenu.clickMenuFileItem.help', useCommandState: () => ({enabled: !!useEngine().host.helpUrl})},
  ABOUT_COMMAND,
];
