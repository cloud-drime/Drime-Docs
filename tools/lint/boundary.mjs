#!/usr/bin/env node
import {builtinModules} from 'node:module';
import {readdirSync, readFileSync} from 'node:fs';
import {dirname, extname, join, relative, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const PACKAGES = ['editor', 'icons', 'demo'];
const SEPARATE = [
  ['editor/src/documents', 'editor/src/sheets'],
  ['editor/src/sheets', 'editor/src/documents'],
];
const SOURCE = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.css']);
const SKIP = new Set(['node_modules', 'dist']);
const BUILTIN = new Set(builtinModules);

const IMPORTS = [
  /^\s*import\s+(?:type\s+)?[^'"`;]*?\bfrom\s*['"]([^'"]+)['"]/gm,
  /^\s*export\s+(?:type\s+)?[^'"`;]*?\bfrom\s*['"]([^'"]+)['"]/gm,
  /^\s*import\s*['"]([^'"]+)['"]/gm,
  /\bimport\(\s*['"]([^'"]+)['"]\s*\)/g,
  /\brequire\(\s*['"]([^'"]+)['"]\s*\)/g,
  /^\s*@import\s+(?:url\()?\s*['"]([^'"]+)['"]/gm,
];

function* files(directory) {
  for (const entry of readdirSync(directory, {withFileTypes: true})) {
    if (SKIP.has(entry.name)) continue;
    const path = join(directory, entry.name);
    if (entry.isDirectory()) yield* files(path);
    else if (SOURCE.has(extname(entry.name))) yield path;
  }
}

const within = (path, directory) => {
  const rel = relative(directory, path);
  return rel === '' || (!rel.startsWith('..') && !rel.startsWith(sep) && !/^[a-zA-Z]:/.test(rel));
};

const packageName = specifier => specifier.split('/').slice(0, specifier.startsWith('@') ? 2 : 1).join('/');

function dependenciesOf(folder) {
  const manifest = JSON.parse(readFileSync(join(root, folder, 'package.json'), 'utf8'));
  return new Set(['@drime-docs/icons', ...['dependencies', 'peerDependencies', 'devDependencies'].flatMap(field => Object.keys(manifest[field] ?? {}))]);
}

function verdict(file, specifier, folder, dependencies) {
  if (specifier.startsWith('node:') || BUILTIN.has(specifier)) return null;
  if (!specifier.startsWith('.') && !specifier.startsWith('/')) {
    return dependencies.has(packageName(specifier)) ? null : 'not a dependency of the package';
  }
  const target = resolve(dirname(file), specifier.replace(/\?.*$/, ''));
  if (!within(target, join(root, folder))) return 'relative path leaving the package';
  const rule = SEPARATE.find(([from, to]) => within(file, join(root, from)) && within(target, join(root, to)));
  return rule ? `${rule[0]} imports nothing from ${rule[1]}` : null;
}

const lineOf = (source, index) => source.slice(0, index).split('\n').length;
const violations = [];
let scanned = 0;

for (const folder of PACKAGES) {
  const dependencies = dependenciesOf(folder);
  for (const file of files(join(root, folder))) {
    scanned++;
    const source = readFileSync(file, 'utf8');
    for (const pattern of IMPORTS) {
      for (const match of source.matchAll(pattern)) {
        const reason = verdict(file, match[1], folder, dependencies);
        if (reason) violations.push(`${relative(root, file)}:${lineOf(source, match.index)}  ${match[1]}  (${reason})`);
      }
    }
  }
}

if (violations.length) {
  console.error(`Boundary check failed: ${violations.length} problem(s).\n`);
  console.error(violations.join('\n'));
  process.exit(1);
}

console.log(`Boundary check passed: ${scanned} file(s) import only their package's dependencies; documents and sheets import nothing from each other.`);
