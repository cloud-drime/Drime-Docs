import {Trans} from '../../../i18n';
import {ConfirmationDialog} from '../../../ui';
import type {EngineHandle} from '../../../engine/engine-context';
import {lazyModule} from '../../../shell/deferred';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {fileSession} from '../../../shell/file/engine-io';
import {copyFileToStorage, createFile, downloadFile, openFromStorage, printFromEngine, startRename} from '../../../shell/file/transfer';
import {exportFormat, ExportFormatId} from './formats';
import {loadPreferences} from './preferences';

const encodingDialog = lazyModule(() => import('./dialogs/encoding-dialog').then(module => module.EncodingDialog));

const HIDE_COMPATIBILITY_WARNING = 'docs.hide-compatibility-warning';

function compatibilityWarningHidden() {
  try {
    return !!localStorage.getItem(HIDE_COMPATIBILITY_WARNING);
  } catch {
    return false;
  }
}

function hideCompatibilityWarning() {
  try {
    localStorage.setItem(HIDE_COMPATIBILITY_WARNING, '1');
  } catch {}
}

async function resolveExportOptions(engine: EngineHandle, id: ExportFormatId): Promise<Record<string, unknown> | null> {
  if (id === 'TXT') {
    const keep = await openEngineDialog(engine, ConfirmationDialog, {
      title: <Trans message="Download as plain text?" />,
      body: <Trans message="Only the text is kept. Images, tables and all formatting are lost." />,
      confirm: <Trans message="Continue" />,
    });
    if (!keep) return null;
    const codePage = await openEngineDialog<{mode: 'save'}, number>(engine, await encodingDialog(), {mode: 'save'});
    return codePage === undefined || codePage === null ? null : {format: id, textCodePage: codePage};
  }
  if (id === 'RTF') {
    const keep = await openEngineDialog(engine, ConfirmationDialog, {
      title: <Trans message="Download as rich text?" />,
      body: <Trans message="Some formatting and advanced features may be lost in this format." />,
      confirm: <Trans message="Continue" />,
    });
    return keep ? {format: id} : null;
  }
  if (id === 'DOCX' || id === 'DOCM' || id === 'DOTX') {
    const compatible = loadPreferences().compatibleSave;
    if (compatible) return {format: id, compatible: true};
    const session = await fileSession(engine);
    if (session.isCompatibilityMode && !compatibilityWarningHidden()) {
      const keep = await openEngineDialog(engine, ConfirmationDialog, {
        title: <Trans message="Update this document's format?" />,
        body: <Trans message="This document uses an older file format. It will be saved in the current format, and its layout may change slightly. You can turn off this conversion in the advanced settings." />,
        confirm: <Trans message="Continue" />,
      });
      if (!keep) return null;
      hideCompatibilityWarning();
    }
    return {format: id, compatible: false};
  }
  return {format: id};
}

export async function downloadAs(engine: EngineHandle, id: ExportFormatId) {
  const options = await resolveExportOptions(engine, id);
  if (options) await downloadFile(engine, options, exportFormat(id)!.extension);
}

export async function saveCopyToStorage(engine: EngineHandle, id: ExportFormatId) {
  const options = await resolveExportOptions(engine, id);
  if (options) await copyFileToStorage(engine, options, exportFormat(id)!.extension);
}

export const printDocument = (engine: EngineHandle) => printFromEngine(engine);

export const createDocument = (engine: EngineHandle, name: string) => createFile(engine, name);

export {openFromStorage, startRename};
