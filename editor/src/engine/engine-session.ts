import type {DocsHost, DocsId, EngineConfig, EngineDocumentType} from '../host';

export function normalizeEngineUrl(url: string | null | undefined): string {
  return (url || '').replace(/\/+$/, '');
}

const ENGINE_FILES: Record<EngineDocumentType, string[]> = {
  word: ['/sdkjs/word/sdk-all-min.js', '/sdkjs/word/sdk-all.js', '/sdkjs/common/AllFonts.js', '/sdkjs/common/libfont/engine/fonts.js', '/sdkjs/common/libfont/engine/fonts.wasm'],
  cell: ['/sdkjs/cell/sdk-all-min.js', '/sdkjs/cell/sdk-all.js', '/sdkjs/common/AllFonts.js', '/sdkjs/common/libfont/engine/fonts.js', '/sdkjs/common/libfont/engine/fonts.wasm', '/sdkjs/cell/css/main.css'],
  slide: ['/sdkjs/slide/sdk-all-min.js', '/sdkjs/slide/sdk-all.js', '/sdkjs/common/AllFonts.js', '/sdkjs/common/libfont/engine/fonts.js', '/sdkjs/common/libfont/engine/fonts.wasm'],
};

const warmed = new Set<string>();

function warmEngine(engineUrl: string, app: EngineDocumentType) {
  const base = normalizeEngineUrl(engineUrl);
  if (!base || typeof document === 'undefined' || warmed.has(base + app)) return;
  warmed.add(base + app);
  const link = (rel: string, href: string) => {
    const element = document.createElement('link');
    element.rel = rel;
    element.href = href;
    document.head.appendChild(element);
  };
  try {
    const origin = new URL(base).origin;
    if (origin !== location.origin) link('preconnect', origin);
  } catch {
    return;
  }
  ENGINE_FILES[app].forEach(path => link('prefetch', base + path));
}

interface SessionRequest {
  fileId: DocsId;
  documentType: EngineDocumentType;
  lang: string;
  mode?: 'edit' | 'view';
}

interface Session {
  key: string;
  at: number;
  config: Promise<EngineConfig>;
  taken: boolean;
}

const SESSION_TTL_MS = 60000;
let latest: Session | null = null;

const keyOf = ({fileId, documentType, lang, mode = 'edit'}: SessionRequest) => `${fileId}|${documentType}|${lang}|${mode}`;

const isFresh = (session: Session | null, key: string): session is Session => !!session && session.key === key && Date.now() - session.at < SESSION_TTL_MS;

function sign(host: DocsHost, {fileId, documentType, lang, mode = 'edit'}: SessionRequest): Promise<EngineConfig> {
  return host.engine.signConfig({fileId, documentType, lang, mode, purpose: 'open'});
}

function start(host: DocsHost, request: SessionRequest, taken: boolean): Session {
  const config = sign(host, request);
  config.catch(() => {});
  latest = {key: keyOf(request), at: Date.now(), config, taken};
  return latest;
}

export function prefetchEngineSession(host: DocsHost, request: SessionRequest) {
  warmEngine(host.engine.url, request.documentType);
  if (!isFresh(latest, keyOf(request))) start(host, request, false);
}

export function engineSession(host: DocsHost, request: SessionRequest): Promise<EngineConfig> {
  const session = latest;
  if (isFresh(session, keyOf(request)) && !session.taken) {
    session.taken = true;
    return session.config;
  }
  return start(host, request, true).config;
}
