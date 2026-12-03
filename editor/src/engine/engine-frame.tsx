import React, {ReactNode, useEffect, useMemo, useRef, useState} from 'react';
import {type DocsDiagnostic, type DocsHttpError, type DocsId, type EngineDocumentType, useLatestHost} from '../host';
import {EngineClient, EngineLifecycleMessage} from './engine-client';
import {EngineStore} from './engine-store';
import {EngineHandle, EngineProvider} from './engine-context';
import {ENGINE_SUBSCRIPTIONS, type EngineSubscription} from './engine-subscriptions';
import {createFocusGuard, FocusGuard} from './engine-focus';
import {readEngineLook, watchEngineLook} from './engine-look';
import {engineSession, normalizeEngineUrl} from './engine-session';
import {engineText} from './engine-text';
import {bootWatchdog} from './boot-watchdog';
import {engineTouchMode} from './engine-touch';
import {message, Trans, useTrans} from '../i18n';

export type EngineStatus = 'loading' | 'opening' | 'ready' | 'failed';

export const ENGINE_ACCESS_LOST = 'access-lost';

function engineFrameBlocked(): boolean {
  return typeof window !== 'undefined' && window.crossOriginIsolated === true && typeof HTMLIFrameElement !== 'undefined' && !('credentialless' in HTMLIFrameElement.prototype);
}

const ERROR_USER_DROP = -100;
const ERROR_CO_AUTHORING_DISCONNECT = -18;
const ERROR_UPDATE_VERSION = -102;
const ERROR_SESSION_ABSOLUTE = -120;
const ERROR_SESSION_TOKEN = -122;
const SESSION_LOST = new Set([ERROR_CO_AUTHORING_DISCONNECT, ERROR_UPDATE_VERSION, ERROR_SESSION_ABSOLUTE, ERROR_SESSION_TOKEN]);

const REOPEN_SPACING_MS = 30_000;
const DROP_REOPEN_WINDOW_MS = 15_000;

const SESSION_DROPPED = 'docs:session-dropped';

export function reopeningAfterDrop(store: EngineStore): boolean {
  const at = store.get(SESSION_DROPPED)?.[0] as number | undefined;
  return at !== undefined && Date.now() - at < DROP_REOPEN_WINDOW_MS;
}

function accessRefused(error: unknown): boolean {
  const status = (error as DocsHttpError | null)?.status;
  return status === 401 || status === 403 || status === 404 || status === 410;
}

export interface EnginePermissions {
  canEdit: boolean;
  buildVersion: string;
}

interface Props {
  fileId: DocsId;
  documentType: EngineDocumentType;
  lang: string;
  mode?: 'edit' | 'view';
  subscriptions?: EngineSubscription[];
  onStatus?: (status: EngineStatus, detail?: string) => void;
  onPermissions?: (permissions: EnginePermissions) => void;
  onShortcut?: (id: string) => void;
  loading?: ReactNode;
  children: (frame: ReactNode) => ReactNode;
}

const NO_SUBSCRIPTIONS: EngineSubscription[] = [];

export function EngineFrame({fileId, documentType, lang, mode = 'edit', subscriptions = NO_SUBSCRIPTIONS, onStatus, onPermissions, onShortcut, loading, children}: Props) {
  const host = useLatestHost();
  const {trans} = useTrans();
  const engineUrl = normalizeEngineUrl(host().engine.url);
  const engineOrigin = useMemo(() => new URL(engineUrl).origin, [engineUrl]);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [status, setStatus] = useState<EngineStatus>('loading');
  const [generation, setGeneration] = useState(0);
  const statusRef = useRef(status);
  statusRef.current = status;

  const callbacks = useRef({onStatus, onPermissions, onShortcut});
  callbacks.current = {onStatus, onPermissions, onShortcut};

  const guard = useRef<FocusGuard | null>(null);
  const frameLoaded = useRef<() => void>(() => {});

  const {handle, focusNow} = useMemo(() => {
    const client = new EngineClient(engineOrigin);
    const store = new EngineStore();
    client.onEvents(events => store.apply(events));
    const focusNow = () => {
      frameRef.current?.focus();
      void client.host('focus', 'held').catch(() => {});
    };
    const handle: EngineHandle = {
      client,
      store,
      get host() {
        return host();
      },
      fileId,
      frame: () => frameRef.current,
      focus: () => (guard.current ? guard.current.focus() : focusNow()),
      restoreFocus: () => guard.current?.request('close'),
    };
    return {handle, focusNow};
  }, [engineOrigin, host, fileId]);

  useEffect(() => {
    handle.client.connect();
    return () => handle.client.disconnect();
  }, [handle]);

  const reopen = useRef<(anyStatus: boolean) => void>(() => {});
  useEffect(() => {
    let wanted = false;
    let last = 0;
    let timer = 0;
    const attempt = () => {
      if (!wanted || document.visibilityState !== 'visible' || !navigator.onLine) return;
      const wait = last + REOPEN_SPACING_MS - Date.now();
      if (wait > 0) {
        window.clearTimeout(timer);
        timer = window.setTimeout(attempt, wait);
        return;
      }
      wanted = false;
      last = Date.now();
      handle.store.set(SESSION_DROPPED, last);
      setGeneration(current => current + 1);
    };
    reopen.current = anyStatus => {
      if (!anyStatus && statusRef.current !== 'ready') return;
      wanted = true;
      attempt();
    };
    document.addEventListener('visibilitychange', attempt);
    window.addEventListener('online', attempt);
    window.addEventListener('focus', attempt);
    return () => {
      reopen.current = () => {};
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', attempt);
      window.removeEventListener('online', attempt);
      window.removeEventListener('focus', attempt);
    };
  }, [handle]);

  useEffect(() => {
    const current = createFocusGuard({frame: () => frameRef.current, isReady: () => statusRef.current === 'ready', focus: focusNow});
    guard.current = current;
    return () => {
      current.dispose();
      if (guard.current === current) guard.current = null;
    };
  }, [focusNow]);

  useEffect(() => {
    const config = engineSession(host(), {fileId, documentType, lang, mode});
    let signFailed = false;
    config.catch(() => {
      signFailed = true;
    });
    const diagnose = (diagnostic: Omit<DocsDiagnostic, 'documentType' | 'mode'>) => {
      try {
        host().diagnostics?.report({...diagnostic, documentType, mode});
      } catch {}
    };
    const report = (next: EngineStatus, detail?: string) => {
      if (next === 'failed' || next === 'ready') watchdog.stop();
      setStatus(next);
      handle.store.set('docs:engine-status', next);
      callbacks.current.onStatus?.(next, detail);
    };
    const watchdog = bootWatchdog(detail => {
      report('failed', detail);
      diagnose({kind: 'boot', stage: 'watchdog', detail});
    });
    if (generation) report('loading');
    frameLoaded.current = watchdog.frameLoaded;
    let stopLook: (() => void) | null = null;
    const offSaveFailed = handle.store.subscribe('docs:save-failed', () => {
      if (handle.store.get('docs:save-failed')?.[0]) diagnose({kind: 'save'});
    });
    const off = handle.client.onLifecycle((message: EngineLifecycleMessage) => {
      const fileEvent = message as unknown as {type: string; name?: unknown; critical?: boolean};
      if (fileEvent.type === 'file:error' && fileEvent.critical && fileEvent.name !== 'UserDrop') {
        diagnose({kind: 'engine', detail: String(fileEvent.name ?? '')});
      }
      if (fileEvent.type === 'file:password-required') watchdog.waitForPerson();
      switch (message.type) {
        case 'loaded':
          watchdog.loaded();
          report('opening');
          stopLook?.();
          stopLook = watchEngineLook(tokens => void handle.client.host('look', tokens).catch(() => {}));
          void boot(handle, config, subscriptions, engineText(documentType, host().translate)).catch(error => {
            const lost = accessRefused(error);
            report('failed', lost ? ENGINE_ACCESS_LOST : String(error));
            diagnose({kind: 'boot', stage: lost ? 'access' : signFailed ? 'sign' : 'boot', detail: lost ? ENGINE_ACCESS_LOST : undefined, error});
          });
          break;
        case 'permissions':
          callbacks.current.onPermissions?.({canEdit: message.canEdit, buildVersion: message.buildVersion});
          break;
        case 'progress':
          watchdog.progress();
          break;
        case 'ready':
          report('ready');
          if (mode === 'edit') handle.focus();
          break;
        case 'refused':
          console.error(`Engine refused ${message.reason}`);
          break;
        case 'pointerdown':
          frameRef.current?.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true}));
          frameRef.current?.dispatchEvent(new PointerEvent('pointerup', {bubbles: true}));
          document.dispatchEvent(new MouseEvent('click', {bubbles: true}));
          guard.current?.request('engine');
          break;
        case 'shortcut':
          callbacks.current.onShortcut?.(message.id);
          break;
        case 'focus-request':
          handle.focus();
          break;
        case 'reopen':
          reopen.current(true);
          break;
        case 'error':
          if (message.id === ERROR_USER_DROP) {
            handle.store.set(SESSION_DROPPED, Date.now());
            setGeneration(current => current + 1);
          } else if (SESSION_LOST.has(message.id)) {
            reopen.current(false);
          }
          break;
      }
    });
    return () => {
      watchdog.stop();
      frameLoaded.current = () => {};
      offSaveFailed();
      off();
      stopLook?.();
    };
  }, [handle, host, fileId, documentType, lang, mode, subscriptions, generation]);

  const [initialTheme] = useState(() => (readEngineLook().dark ? 'dark' : 'light'));
  const [blocked] = useState(engineFrameBlocked);
  const [touch] = useState(() => engineTouchMode(documentType));
  const src = `${engineUrl}/drime-engine/apps/${documentType}/main/index.html?parentOrigin=${encodeURIComponent(window.location.origin)}&theme=${initialTheme}${touch ? '&mobile=1' : ''}`;

  const frame = blocked ? (
    <div className="flex h-full w-full flex-col items-center justify-center gap-12 p-24 text-center text-sm text-muted" data-engine-blocked>
      <Trans message="This browser can't show the document on this page." />
      <button type="button" className="rounded-md border px-12 py-6 text-main hover:bg-hover" onClick={() => window.location.reload()}>
        <Trans message="Reload the page" />
      </button>
    </div>
  ) : (
    <div className="relative h-full w-full overflow-hidden">
      <iframe
        key={generation}
        ref={element => {
          (frameRef as React.MutableRefObject<HTMLIFrameElement | null>).current = element;
          if (element?.contentWindow) handle.client.attach(element.contentWindow);
        }}
        src={src}
        title={trans(message('Document'))}
        {...(window.crossOriginIsolated ? {credentialless: ''} : {})}
        allow="clipboard-read; clipboard-write"
        className="block h-full w-full border-0"
        onLoad={event => {
          const target = (event.target as HTMLIFrameElement).contentWindow;
          if (target) handle.client.attach(target);
          frameLoaded.current();
        }}
      />
      {status !== 'ready' && loading}
    </div>
  );

  return <EngineProvider value={handle}>{children(frame)}</EngineProvider>;
}

async function boot(handle: EngineHandle, config: Promise<object>, extraSubscriptions: EngineSubscription[], text: Record<string, string>) {
  await handle.client.host('subscribe', [...ENGINE_SUBSCRIPTIONS, ...extraSubscriptions]);
  await handle.client.host('boot', {...(await config), translate: text});
}
