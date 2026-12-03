import type {EngineHandle} from '../../../engine/engine-context';

export interface Macro {
  guid: string;
  name: string;
  autostart: boolean;
  value: string;
}

export interface MacroList {
  canEdit: boolean;
  current: number;
  macros: Macro[];
}

export interface RunResult {
  ok: boolean;
  error?: string;
  code?: string;
}

export interface AutostartResult {
  ok: boolean;
  code?: string;
  results?: {guid: string; ok: boolean; error?: string}[];
}

export const listMacros = (engine: EngineHandle) => engine.client.host<MacroList>('macrosList');

export const saveMacros = (engine: EngineHandle, macros: Macro[], current: number) =>
  engine.client.host<{saved: boolean; changed?: boolean}>('macrosSave', {macros, current});

export const runSavedMacro = (engine: EngineHandle, guid: string) => engine.client.host<RunResult>('macrosRun', guid);

export const runMacroCode = (engine: EngineHandle, code: string) => engine.client.host<RunResult>('macrosRunCode', code);

export const runAutostartMacros = (engine: EngineHandle) => engine.client.host<AutostartResult>('fileRunMacros');

export function newGuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 14)}`;
}

const TRUST_KEY = 'docs.macros.trusted.v1';
const TRUST_LIMIT = 300;

function readTrusted(): string[] {
  try {
    const stored = JSON.parse(localStorage.getItem(TRUST_KEY) ?? '[]');
    return Array.isArray(stored) ? stored.filter(item => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

function fallbackDigest(text: string) {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const char = text.charCodeAt(i);
    a = Math.imul(a ^ char, 2654435761);
    b = Math.imul(b ^ char, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return `f${(b >>> 0).toString(16)}${(a >>> 0).toString(16)}${text.length.toString(16)}`;
}

async function digest(code: string) {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code));
      return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
    } catch {}
  }
  return fallbackDigest(code);
}

export async function isTrusted(code: string) {
  return readTrusted().includes(await digest(code));
}

export async function trustCode(codes: string[]) {
  if (!codes.length) return;
  const added = await Promise.all(codes.map(digest));
  const kept = readTrusted().filter(item => !added.includes(item));
  try {
    localStorage.setItem(TRUST_KEY, JSON.stringify([...kept, ...added].slice(-TRUST_LIMIT)));
  } catch {}
}
