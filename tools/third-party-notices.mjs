#!/usr/bin/env node
import {existsSync, readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const WORKSPACES = ['editor', 'icons', 'demo'];
const BUILD_OUTPUT = ['tailwindcss'];
const LICENSE_FILE = /^(licen[cs]e|copying|notice)([.-].*)?$/i;
const RULE = '-'.repeat(79);

const MIT = holder => `MIT License

Copyright (c) ${holder}

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`;

const manifestOf = directory => JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8'));

function locate(from, name) {
  for (let directory = from; ; directory = dirname(directory)) {
    const candidate = join(directory, 'node_modules', name);
    if (existsSync(join(candidate, 'package.json'))) return candidate;
    if (directory === root || dirname(directory) === directory) throw new Error(`${name} is not installed (needed by ${from})`);
  }
}

const found = new Map();

function visit(directory, transitive = true) {
  const manifest = manifestOf(directory);
  const key = `${manifest.name}@${manifest.version}`;
  if (found.has(key)) return;
  found.set(key, {directory, manifest});
  if (!transitive) return;
  for (const name of Object.keys({...manifest.dependencies, ...manifest.peerDependencies})) {
    if (manifest.peerDependenciesMeta?.[name]?.optional) continue;
    visit(locate(directory, name));
  }
}

for (const workspace of WORKSPACES) {
  const manifest = manifestOf(join(root, workspace));
  for (const name of Object.keys({...manifest.dependencies, ...manifest.peerDependencies})) {
    if (!name.startsWith('@drime-docs/')) visit(locate(join(root, workspace), name));
  }
}
for (const name of BUILD_OUTPUT) visit(locate(root, name), false);

const licenseOf = manifest => (typeof manifest.license === 'string' ? manifest.license : manifest.license?.type ?? '');
const repositoryOf = manifest => {
  const url = typeof manifest.repository === 'string' ? manifest.repository : manifest.repository?.url;
  return (url ?? manifest.homepage ?? '').replace(/^git\+/, '').replace(/\.git$/, '').replace(/^git:\/\//, 'https://').replace(/^github:/, 'https://github.com/');
};
const authorOf = manifest => (typeof manifest.author === 'string' ? manifest.author : manifest.author?.name ?? '').replace(/\s*[<(].*$/, '').trim();
const filesOf = directory =>
  readdirSync(directory)
    .filter(file => LICENSE_FILE.test(file))
    .sort()
    .map(file => readFileSync(join(directory, file), 'utf8').replace(/\r\n/g, '\n').trim());

const components = [...found.values()].sort((a, b) => a.manifest.name.localeCompare(b.manifest.name));
const byRepository = new Map();
for (const {directory, manifest} of components) {
  const texts = filesOf(directory);
  if (texts.length && !byRepository.has(repositoryOf(manifest))) byRepository.set(repositoryOf(manifest), texts);
}

const sections = components.map(({directory, manifest}) => {
  let texts = filesOf(directory);
  if (!texts.length && byRepository.has(repositoryOf(manifest))) {
    texts = ['The package ships no license file. License of its source repository:', ...byRepository.get(repositoryOf(manifest))];
  } else if (!texts.length && licenseOf(manifest) === 'MIT' && authorOf(manifest)) {
    texts = ['The package ships no license file. Standard MIT text, with the author named in its package.json:', MIT(authorOf(manifest))];
  } else if (!texts.length) {
    throw new Error(`${manifest.name} ships no license file and has no known license text`);
  }
  const head = [`${manifest.name} ${manifest.version}`, `License: ${licenseOf(manifest)}`, repositoryOf(manifest)].filter(Boolean);
  return [...head, '', ...texts].join('\n');
});

const intro = [
  'THIRD-PARTY NOTICES',
  '',
  'Drime Docs includes the third-party software listed below. Each entry gives the',
  'version, the license and the license text shipped with the component.',
  '',
  'The icons are Tabler Icons (@tabler/icons, @tabler/icons-react), MIT license,',
  'copyright Paweł Kuna, https://tabler.io/icons.',
  '',
  'ONLYOFFICE Docs Community Edition, the document engine, is not part of this',
  'repository. It is distributed by Ascensio System SIA with its own notices: the',
  '3rd-Party.txt file and the license folder of its release, and the 3DPARTY.md',
  'file of each of its source repositories.',
];

writeFileSync(join(root, 'THIRD_PARTY_NOTICES'), `${[intro.join('\n'), ...sections].join(`\n\n${RULE}\n\n`)}\n`);
console.log(`THIRD_PARTY_NOTICES written: ${sections.length} component(s).`);
