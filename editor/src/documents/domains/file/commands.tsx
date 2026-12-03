import type {ComponentType} from 'react';
import {message, type MessageDescriptor} from '../../../i18n';
import {toast} from '../../../ui';
import {useEditorMode} from '../../../commands/command-context';
import type {CommandContext, OfficeCommand} from '../../../commands/command';
import {useEngineValue} from '../../../engine/engine-context';
import {lazyModule} from '../../../shell/deferred';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {branded} from '../../../shell/file/brand';
import {fileSession} from '../../../shell/file/engine-io';
import {
  ABOUT_COMMAND,
  HELP_COMMAND,
  OPEN_FILE_COMMAND,
  preloadSharedFileDialogs,
  printCommand,
  RENAME_FILE_COMMAND,
  templateGalleryCommand,
  useSessionPermission,
  useSessionValue,
  VERSION_HISTORY_COMMAND,
} from '../../../shell/file/commands';
import {useSaveState} from '../../../shell/save-status';
import {createDocument, downloadAs, printDocument, saveCopyToStorage} from './actions';
import type {ProtectionMode} from './dialogs/document-password-dialogs';
import type {ExportFormatId} from './formats';
import {icons} from './icons';

const passwordDialogs = lazyModule(() => import('./dialogs/document-password-dialogs'));
const newDocumentDialog = lazyModule(() => import('./new-document-dialog').then(module => module.NewDocumentDialog));
const docInfoDialog = lazyModule(() => import('./dialogs/doc-info-dialog').then(module => module.DocInfoDialog));
const advancedSettingsDialog = lazyModule(() => import('./dialogs/advanced-settings-dialog').then(module => module.AdvancedSettingsDialog));
const autoCorrectDialog = lazyModule(() => import('./dialogs/autocorrect-dialog').then(module => module.AutoCorrectDialog));
const shortcutsDialog = lazyModule(() => import('./dialogs/shortcuts-dialog').then(module => module.ShortcutsDialog));

export function preloadFileDialogs() {
  preloadSharedFileDialogs();
  [passwordDialogs, newDocumentDialog, docInfoDialog, advancedSettingsDialog, autoCorrectDialog, shortcutsDialog].forEach(dialog => dialog.preload());
}

const useCanDownload = () => ({enabled: useSessionPermission('download')});

function useProtection() {
  return useEngineValue('docs:protection', args => (args[0] as {mode: string; hasPassword: boolean} | undefined) ?? null, null);
}

async function runNew({engine}: CommandContext) {
  const name = await openEngineDialog<object, string>(engine, await newDocumentDialog(), {});
  if (!name) return;
  await createDocument(engine, name).catch(() => toast.danger(message('Could not create the document')));
}

async function runSave({engine}: CommandContext) {
  const session = await fileSession(engine);
  await engine.client.host('fileSave', session.canForcesave);
}

async function runPassword({engine}: CommandContext) {
  const {SetPasswordDialog} = await passwordDialogs();
  const password = await openEngineDialog<object, string>(engine, SetPasswordDialog, {});
  if (password) await engine.client.host('fileSetPassword', password);
}

async function runProtect({engine}: CommandContext) {
  const state = await engine.client.host<{mode: string; hasPassword: boolean}>('fileProtectionState');
  const {ProtectDocumentDialog, UnlockDialog} = await passwordDialogs();
  if (state.mode !== 'None') {
    if (state.hasPassword) {
      const password = await openEngineDialog<object, string>(engine, UnlockDialog, {});
      if (password) await engine.client.host('fileUnprotect', password);
    } else {
      await engine.client.host('fileUnprotect', '');
    }
    return;
  }
  const choice = await openEngineDialog<object, {mode: ProtectionMode; password: string}>(engine, ProtectDocumentDialog, {});
  if (choice) await engine.client.host('fileProtect', choice.mode, choice.password);
}

const dialogCommand = (id: string, label: MessageDescriptor, dialog: () => Promise<ComponentType<object>>) => ({
  id,
  label,
  run: async ({engine}: CommandContext) => openEngineDialog(engine, await dialog(), {}),
});

export const FILE_COMMANDS: OfficeCommand[] = [
  {
    id: 'file.new',
    label: message('New document'),
    icon: icons.newFile,
    upstream: 'LeftMenu.onCreateNew',
    run: context => runNew(context),
  },
  templateGalleryCommand('word'),
  OPEN_FILE_COMMAND,
  {
    id: 'file.save',
    label: message('Save'),
    icon: icons.save,
    edits: true,
    shortcut: {key: 'S', mod: true},
    upstream: 'Toolbar.tryToSave',
    useCommandState: () => {
      const state = useSaveState();
      const canForcesave = useSessionValue(session => !!session.canForcesave, false);
      return {enabled: !state.disconnected && (state.canSave || canForcesave)};
    },
    run: context => runSave(context),
  },
  {
    id: 'file.download',
    label: message('Download as'),
    icon: icons.download,
    upstream: 'LeftMenu.clickSaveAsFormat',
    useCommandState: useCanDownload,
    run: ({engine}, format: ExportFormatId) => downloadAs(engine, format ?? 'DOCX'),
  },
  branded({
    id: 'file.save-copy',
    label: message('Save a copy in :storage'),
    icon: icons.copy,
    upstream: 'LeftMenu.saveAsInWopi',
    useCommandState: useCanDownload,
    run: ({engine}, format: ExportFormatId) => saveCopyToStorage(engine, format ?? 'DOCX'),
  }),
  printCommand(({engine}) => printDocument(engine)),
  RENAME_FILE_COMMAND,
  {...dialogCommand('file.info', message('Document info'), docInfoDialog), icon: icons.info, upstream: 'FileMenuPanels.DocumentInfo'},
  VERSION_HISTORY_COMMAND,
  {
    id: 'file.protect-password',
    label: message('Set a password…'),
    icon: icons.lock,
    edits: true,
    upstream: 'Protection.addPassword',
    useCommandState: () => {
      const has = useEngineValue('asc_onDocumentPassword', args => !!args[0], false);
      const can = useSessionValue(session => session.canPasswordProtect !== false, true);
      return {enabled: can, label: has ? message('Change the password…') : undefined};
    },
    run: context => runPassword(context),
  },
  {
    id: 'file.protect-remove-password',
    label: message('Remove the password'),
    icon: icons.unlock,
    edits: true,
    upstream: 'Protection.deletePassword',
    useCommandState: () => ({enabled: useEngineValue('asc_onDocumentPassword', args => !!args[0], false)}),
    run: ({engine}) => engine.client.host('fileRemovePassword'),
  },
  {
    id: 'file.protect-document',
    label: message('Restrict editing…'),
    icon: icons.lock,
    upstream: 'DocProtection.onProtectDocClick',
    useCommandState: () => {
      const protection = useProtection();
      const mode = useEditorMode();
      const protectedNow = !!protection && protection.mode !== 'None';
      return {checked: protectedNow, enabled: protectedNow || mode === 'edit', label: protectedNow ? message('Remove the restriction') : undefined};
    },
    run: context => runProtect(context),
  },
  {...dialogCommand('file.settings', message('Advanced settings…'), advancedSettingsDialog), icon: icons.settings, upstream: 'FileMenuPanels.Settings'},
  {...dialogCommand('file.autocorrect', message('Autocorrect…'), autoCorrectDialog), icon: icons.autocorrect, upstream: 'AutoCorrectDialog'},
  {...HELP_COMMAND, shortcut: {key: 'F1'}, upstream: 'LeftMenu.showHelp'},
  {...dialogCommand('file.shortcuts', message('Keyboard shortcuts'), shortcutsDialog), icon: icons.keyboard, upstream: 'FileMenuPanels.Help'},
  ABOUT_COMMAND,
];
