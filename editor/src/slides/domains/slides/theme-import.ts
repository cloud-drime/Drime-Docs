import {message} from '../../../i18n';
import {toast} from '../../../ui';
import {EngineClient, PROTOCOL} from '../../../engine/engine-client';
import {normalizeEngineUrl} from '../../../engine/engine-session';
import type {EngineHandle} from '../../../engine/engine-context';

const PRESENTATION = /\.(pptx|pptm|ppt|potx|potm|pot|ppsx|ppsm|pps|odp|otp)$/i;
const THEME_FILE = /\.(pptx|pptm|ppt|potx|potm|pot|thmx|odp|otp)$/i;
const THEME_ACCEPT = '.pptx,.pptm,.ppt,.potx,.potm,.pot,.thmx,.odp,.otp';
const OPEN_TIMEOUT_MS = 1800000;

let nextUpload = 1;
const CRITICAL = -1;

function readDeck(engine: EngineHandle, config: Record<string, unknown>): Promise<string> {
  const base = normalizeEngineUrl(engine.host.engine.url);
  const origin = new URL(base).origin;
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  frame.style.cssText = 'position:fixed;left:-20000px;top:0;width:1280px;height:800px;border:0;visibility:hidden;pointer-events:none';
  frame.src = `${base}/drime-engine/apps/slide/main/index.html?parentOrigin=${encodeURIComponent(window.location.origin)}`;
  const client = new EngineClient(origin);
  let timer = 0;
  const cleanup = () => {
    window.clearTimeout(timer);
    client.disconnect();
    frame.remove();
  };
  return new Promise<string>((resolve, reject) => {
    timer = window.setTimeout(() => reject(new Error('The presentation took too long to open')), OPEN_TIMEOUT_MS);
    client.onLifecycle(lifecycle => {
      if (lifecycle.type === 'loaded') void client.host('boot', config).catch(reject);
      else if (lifecycle.type === 'ready') client.call<string>('asc_nativeGetFile').then(resolve, reject);
      else if (lifecycle.type === 'error' && lifecycle.level === CRITICAL) reject(new Error(`Engine error ${lifecycle.id}`));
    });
    client.connect();
    document.body.appendChild(frame);
    if (frame.contentWindow) client.attach(frame.contentWindow);
  }).finally(cleanup);
}

function pickThemeFile(): Promise<File | null> {
  return new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = THEME_ACCEPT;
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.click();
  });
}

export async function importThemeFromDevice(engine: EngineHandle, scope: 'deck' | 'selection'): Promise<boolean> {
  const file = await pickThemeFile();
  engine.focus();
  const frame = engine.frame();
  if (!file || !frame?.contentWindow) return false;
  if (!THEME_FILE.test(file.name)) {
    toast.danger(message('Choose a presentation to import its theme'));
    return false;
  }
  const buffer = await file.arrayBuffer();
  const id = nextUpload++;
  const error = await new Promise<string | undefined>(resolve => {
    const timer = window.setTimeout(() => {
      off();
      resolve('timeout');
    }, OPEN_TIMEOUT_MS);
    const off = engine.client.onLifecycle(raw => {
      const event = raw as unknown as {type: string; id?: number; error?: string};
      if (event.type !== 'theme-upload-done' || event.id !== id) return;
      off();
      window.clearTimeout(timer);
      resolve(event.error);
    });
    frame.contentWindow!.postMessage({protocol: PROTOCOL, type: 'theme-upload', id, name: file.name, buffer, scope}, new URL(frame.src).origin, [buffer]);
  });
  if (error === undefined) return true;
  toast.danger(message('The theme could not be imported'));
  return false;
}

export async function importTheme(engine: EngineHandle, scope: 'deck' | 'selection'): Promise<boolean> {
  const pick = engine.host.files.pick;
  if (!pick) return false;
  const picked = await pick({kind: 'document', title: message('Import a theme'), confirmLabel: message('Import'), excludeFileId: engine.fileId});
  engine.focus();
  const file = picked?.files[0];
  if (!file) return false;
  if (!PRESENTATION.test(file.name)) {
    toast.danger(message('Choose a presentation to import its theme'));
    return false;
  }
  try {
    const config = await engine.host.engine.signConfig({fileId: file.id, documentType: 'slide', lang: engine.host.locale, mode: 'view', purpose: 'compare'});
    const binary = await readDeck(engine, config);
    return await engine.client.host<boolean>('slideImportTheme', binary, scope);
  } catch {
    toast.danger(message('The theme could not be imported'));
    return false;
  }
}
