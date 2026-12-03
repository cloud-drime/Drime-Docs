import {message} from '../../i18n';
import {toast} from '../../ui';
import type {EngineDocumentType} from '../../host';
import type {EngineHandle} from '../../engine/engine-context';
import {currentFile, deliverBlob, extensionOfUrl, fetchFromEngine, waitForEngineEvent, withExtension} from './engine-io';
import {storageNameOf} from './brand';

async function produceFile(engine: EngineHandle, options: Record<string, unknown>) {
  const produced = waitForEngineEvent(engine, 'asc_onDownloadUrl');
  await engine.client.host('fileDownloadAs', options);
  const [url] = await produced;
  const file = await fetchFromEngine(engine, String(url));
  const finish = engine.host.files.finishExport;
  const blob = finish ? await finish(file, extensionOfUrl(String(url), '')).catch(() => file) : file;
  return {url: String(url), blob};
}

export async function downloadFile(engine: EngineHandle, options: Record<string, unknown>, extension: string) {
  const job = produceFile(engine, options).then(async ({url, blob}) => {
    const file = await currentFile(engine);
    deliverBlob(blob, withExtension(file.name, extensionOfUrl(url, extension)));
  });
  await toast.promise(job, {
    loading: message('Preparing your download…'),
    success: message('Download ready'),
    error: message('Could not download the file.'),
  });
}

export async function copyFileToStorage(engine: EngineHandle, options: Record<string, unknown>, extension: string) {
  const job = produceFile(engine, options).then(async ({url, blob}) => {
    const file = await currentFile(engine);
    const name = withExtension(file.name, extensionOfUrl(url, extension));
    await engine.host.files.saveCopy(file, new File([blob], name, {type: blob.type}));
  });
  await toast.promise(job, {
    loading: message('Saving a copy…'),
    success: message('Copy saved in :storage', {values: {storage: storageNameOf(engine.host)}}),
    error: message('The copy could not be saved'),
  });
}

function printBlob(blob: Blob) {
  const url = URL.createObjectURL(new Blob([blob], {type: 'application/pdf'}));
  const frame = document.createElement('iframe');
  frame.setAttribute('style', 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden');
  frame.src = url;
  const cleanUp = () => {
    frame.remove();
    URL.revokeObjectURL(url);
  };
  frame.onload = () => {
    try {
      frame.contentWindow!.focus();
      frame.contentWindow!.print();
      window.setTimeout(cleanUp, 120000);
    } catch {
      window.open(url, '_blank', 'noopener');
      window.setTimeout(cleanUp, 120000);
    }
  };
  document.body.append(frame);
}

export async function printFromEngine(engine: EngineHandle, ...args: unknown[]) {
  const job = (async () => {
    const produced = waitForEngineEvent(engine, 'asc_onPrintUrl');
    await engine.client.host('filePrint', ...args);
    const [url] = await produced;
    printBlob(await fetchFromEngine(engine, String(url)));
  })();
  await toast.promise(job, {
    loading: message('Preparing the document for printing…'),
    success: message('Ready to print'),
    error: message('The document could not be printed'),
  });
}

export async function createFile(engine: EngineHandle, name: string, documentType?: EngineDocumentType) {
  const created = await engine.host.files.create(await currentFile(engine), name, documentType);
  engine.host.navigation.openFile(created.id, {newTab: true, documentType});
}

export async function openFromStorage(engine: EngineHandle) {
  engine.host.navigation.openFolder(await currentFile(engine));
}

export function startRename() {
  document.querySelector<HTMLButtonElement>('.office-header [data-file-name]')?.click();
}
