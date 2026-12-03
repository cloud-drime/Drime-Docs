import type {DocsFile} from '../../host';
import type {EngineHandle} from '../../engine/engine-context';

export interface FileSession {
  modified: boolean;
  canSave: boolean;
  everModified: boolean;
  disconnected: boolean;
  editors: number;
  canPasswordProtect: boolean;
  isCompatibilityMode: boolean;
  canForcesave: boolean;
  permissions: Record<string, unknown>;
  fileType: string;
  title: string;
  mode: string;
}

export function fileSession(engine: EngineHandle) {
  return engine.client.host<FileSession>('fileSession');
}

let tokens = 0;

const CONVERSION_ERRORS = new Set([
  'Unknown',
  'ConvertationTimeout',
  'ConvertationSaveError',
  'ConvertationPassword',
  'DownloadError',
  'VKeyEncrypt',
  'KeyExpire',
  'AccessDeny',
  'CoAuthoringDisconnect',
  'EditingError',
  'Warning',
]);

export function waitForEngineEvent(engine: EngineHandle, name: string, timeoutMs = 3600000): Promise<unknown[]> {
  return new Promise((resolve, reject) => {
    let timer = 0;
    const finish = (act: () => void) => {
      window.clearTimeout(timer);
      offEvent();
      offError();
      act();
    };
    const offEvent = engine.store.subscribe(name, () => finish(() => resolve(engine.store.get(name) ?? [])));
    const offError = engine.client.onLifecycle(message => {
      const event = message as unknown as {type: string; name?: string};
      if (event.type === 'file:error' && CONVERSION_ERRORS.has(event.name ?? '')) {
        finish(() => reject(new Error(event.name)));
      }
    });
    timer = window.setTimeout(() => finish(() => reject(new Error(`${name} timed out`))), timeoutMs);
  });
}

interface BlobMessage {
  type: string;
  token: string;
  buffer?: ArrayBuffer;
  mime?: string;
  error?: string;
}

export function fetchFromEngine(engine: EngineHandle, url: string): Promise<Blob> {
  const token = `file-${Date.now()}-${++tokens}`;
  return new Promise((resolve, reject) => {
    const off = engine.client.onLifecycle(raw => {
      const message = raw as unknown as BlobMessage;
      if (message.type !== 'file:blob' || message.token !== token) return;
      off();
      if (message.error || !message.buffer) reject(new Error(message.error || 'empty file'));
      else resolve(new Blob([message.buffer], {type: message.mime || 'application/octet-stream'}));
    });
    engine.client.host('fileFetch', token, url).catch(error => {
      off();
      reject(error);
    });
  });
}

export function deliverBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export function currentFile(engine: EngineHandle): Promise<DocsFile> {
  return engine.host.files.get(engine.fileId);
}

export function withExtension(name: string, extension: string) {
  const dot = name.lastIndexOf('.');
  return `${dot > 0 ? name.slice(0, dot) : name}${extension}`;
}

export function extensionOfUrl(url: string, fallback: string) {
  const name = new URL(url, window.location.href).searchParams.get('filename') ?? '';
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot).toLowerCase() : fallback;
}
