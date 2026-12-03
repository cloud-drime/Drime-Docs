import {toast} from '../ui';
import {message} from '../i18n';
import type {EngineHandle} from '../engine/engine-context';
import {PROTOCOL} from '../engine/engine-client';
import {UPLOAD_ERROR} from './constants';

export type UploadTarget =
  | {kind: 'insert'}
  | {kind: 'replace-image'}
  | {kind: 'shape-fill'; textureType: number}
  | {kind: 'slide-background'; blipType: number}
  | {kind: 'placeholder'};

const TIMEOUT_MS = 3600000;

let nextId = 1;

export async function sendFilesToEngine(engine: EngineHandle, files: File[], target: UploadTarget = {kind: 'insert'}): Promise<void> {
  const frame = engine.frame();
  if (!frame?.contentWindow || !files.length) return;
  const parts = await Promise.all(files.map(async file => ({name: file.name, type: file.type, buffer: await file.arrayBuffer()})));
  const id = nextId++;
  const origin = new URL(frame.src).origin;
  const result = new Promise<number | undefined>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      off();
      reject(new Error('Upload timed out'));
    }, TIMEOUT_MS);
    const off = engine.client.onLifecycle(raw => {
      const event = raw as unknown as {type: string; id?: number; error?: number};
      if (event.type !== 'media-upload-done' || event.id !== id) return;
      off();
      window.clearTimeout(timer);
      resolve(event.error);
    });
  });
  frame.contentWindow.postMessage(
    {protocol: PROTOCOL, type: 'media-upload', id, files: parts, target},
    origin,
    parts.map(part => part.buffer),
  );
  const error = await result.catch(() => UPLOAD_ERROR.Unknown as number);
  if (error === undefined) return;
  if (error === UPLOAD_ERROR.UplImageSize) toast.danger(message('The image is too large (maximum 25 MB)'));
  else if (error === UPLOAD_ERROR.UplImageExt) toast.danger(message('Unsupported image format'));
  else if (error === UPLOAD_ERROR.UplImageUrl) toast.danger(message('The image URL is not valid'));
  else toast.danger(message('The image could not be uploaded'));
}

const IMAGE_ACCEPT = '.bmp,.gif,.jpg,.jpeg,.png,.svg,.tif,.tiff,.webp,image/*';

export function pickImageFiles(multiple = false): Promise<File[]> {
  return new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = IMAGE_ACCEPT;
    input.multiple = multiple;
    input.onchange = () => resolve(input.files ? Array.from(input.files) : []);
    input.click();
  });
}
