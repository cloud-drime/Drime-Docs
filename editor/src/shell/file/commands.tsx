import {CategoryIcon, FolderIcon, InfoSquareIcon, PencilLineIcon, PrinterIcon, QuestionIcon, TimeCircleIcon} from '@drime-docs/icons';
import {message} from '../../i18n';
import type {CommandContext, OfficeCommand} from '../../commands/command';
import {useEngine, useEngineValue} from '../../engine/engine-context';
import type {EngineDocumentType} from '../../host';
import {lazyModule} from '../deferred';
import {openEngineDialog} from '../engine-dialog';
import {branded} from './brand';
import {type FileSession, fileSession} from './engine-io';
import {openFromStorage, startRename} from './transfer';

const versionHistoryDialog = lazyModule(() => import('./version-history-dialog'));
const aboutDialog = lazyModule(() => import('./about-dialog').then(module => module.AboutDialog));

export function preloadSharedFileDialogs() {
  [versionHistoryDialog, aboutDialog].forEach(dialog => dialog.preload());
}

export function useSessionValue<T>(select: (session: FileSession) => T, fallback: T) {
  return useEngineValue('docs:session', args => (args[0] ? select(args[0] as FileSession) : fallback), fallback);
}

export const useSessionPermission = (name: string) => useSessionValue(session => session.permissions?.[name] !== false, true);

async function openVersionHistory({engine}: CommandContext) {
  if (!engine.host.versions) return;
  const [session, {VersionHistoryDialog}] = await Promise.all([fileSession(engine), versionHistoryDialog()]);
  await openEngineDialog(engine, VersionHistoryDialog, {
    fileId: engine.fileId,
    canRestore: session.mode !== 'view' && session.permissions.edit !== false && !session.disconnected,
  });
}

export const OPEN_FILE_COMMAND: OfficeCommand = {
  id: 'file.open',
  label: message('Open…'),
  icon: <FolderIcon size="sm" />,
  upstream: 'LeftMenu.onOpenRecent',
  run: ({engine}) => openFromStorage(engine),
};

export function templateGalleryCommand(type: EngineDocumentType): OfficeCommand {
  return {
    id: 'file.new-from-template',
    label: message('From a template…'),
    icon: <CategoryIcon size="sm" />,
    useCommandState: () => ({enabled: !!useEngine().host.ui?.openTemplateGallery}),
    run: ({engine}) => engine.host.ui?.openTemplateGallery?.(type),
  };
}

export const RENAME_FILE_COMMAND: OfficeCommand = {
  id: 'file.rename',
  label: message('Rename'),
  icon: <PencilLineIcon size="sm" />,
  edits: true,
  upstream: 'LeftMenu.clickMenuFileItem',
  run: () => startRename(),
};

export const VERSION_HISTORY_COMMAND: OfficeCommand = {
  id: 'file.history',
  label: message('Version history'),
  icon: <TimeCircleIcon size="sm" />,
  upstream: 'LeftMenu.showHistory',
  run: openVersionHistory,
};

export const HELP_COMMAND: OfficeCommand = {
  id: 'file.help',
  label: message('Help center'),
  icon: <QuestionIcon size="sm" />,
  run: ({engine}) => {
    const url = engine.host.helpUrl;
    if (url) window.open(url, '_blank', 'noopener');
  },
};

export const ABOUT_COMMAND: OfficeCommand = branded({
  id: 'file.about',
  label: message('About :name'),
  icon: <InfoSquareIcon size="sm" />,
  upstream: 'Common.Views.About',
  run: async ({engine}) => openEngineDialog(engine, await aboutDialog(), {}),
});

export const printCommand = (run: OfficeCommand['run']): OfficeCommand => ({
  id: 'file.print',
  label: message('Print'),
  icon: <PrinterIcon size="sm" />,
  shortcut: {key: 'P', mod: true},
  upstream: 'LeftMenu.clickToolbarPrint',
  useCommandState: () => ({enabled: useSessionPermission('print')}),
  run,
});
