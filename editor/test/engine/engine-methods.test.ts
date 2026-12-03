import {readdirSync, readFileSync, statSync} from 'node:fs';
import {join, relative, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {runInNewContext} from 'node:vm';
import {describe, expect, it} from 'vitest';

const SOURCES = fileURLToPath(new URL('../../src/', import.meta.url));
const ALLOWLIST = new URL('../../../engine-host/public/engine-methods.js', import.meta.url);
const APPS: Record<string, string[]> = {documents: ['word'], sheets: ['cell'], slides: ['slide']};
const ALL_APPS = ['word', 'cell', 'slide'];

function allowlist(): Record<string, string[]> {
  const sandbox = {window: {} as {DocsEngineMethods?: Record<string, string[]>}};
  runInNewContext(readFileSync(ALLOWLIST, 'utf8'), sandbox);
  return sandbox.window.DocsEngineMethods!;
}

function files(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : /\.tsx?$/.test(name) ? [path] : [];
  });
}

const CALL = /\bcall(?:<[^>()]*>)?\(\s*(?:'([A-Za-z_$][\w$]*)'|[^'(),]*\?\s*'([A-Za-z_$][\w$]*)'\s*:\s*'([A-Za-z_$][\w$]*)')/g;

function engineCalls() {
  const calls: {file: string; method: string; apps: string[]}[] = [];
  for (const file of files(SOURCES)) {
    const where = relative(SOURCES, file);
    const apps = APPS[where.split(sep)[0]] ?? ALL_APPS;
    for (const match of readFileSync(file, 'utf8').matchAll(CALL)) {
      for (const method of match.slice(1).filter(Boolean)) calls.push({file: where, method, apps});
    }
  }
  return calls;
}

describe('engine methods allowlist', () => {
  const allowed = allowlist();
  const calls = engineCalls();

  it('finds the engine calls of the editor', () => {
    expect(calls.length).toBeGreaterThan(100);
  });

  it('allows every engine method the editor calls by name', () => {
    const refused = calls.filter(call => !call.apps.some(app => allowed[app]?.includes(call.method))).map(call => `${call.method} (${call.file})`);
    expect(refused).toEqual([]);
  });

  it('lists each method once per engine, in order', () => {
    for (const app of ALL_APPS) {
      const methods = allowed[app];
      expect(methods).toEqual([...new Set(methods)].sort());
    }
  });
});
