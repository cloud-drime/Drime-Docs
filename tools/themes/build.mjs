#!/usr/bin/env node
import {spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildPptx} from './pptx.mjs';
import {THEMES} from './themes.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const publicThemes = resolve(here, '../../engine-host/public/themes');

function option(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
}

const template = option('template', null);

const engineRoot = process.env.ENGINE_ROOT ?? fileURLToPath(new URL('../../.engine', import.meta.url));
const documentServer = resolve(option('engine', join(engineRoot, 'runtime/documentserver')));
const out = resolve(option('out', join(tmpdir(), 'themes')));
const skipCompile = process.argv.includes('--skip-compile');

export function sampleSlides(theme) {
  return [
    {layout: 'title', content: {title: theme.name, subtitle: `${theme.fonts.major} & ${theme.fonts.minor}`}},
    {layout: 'section', content: {title: 'Section header', body: 'A short line to introduce what comes next'}},
    {
      layout: 'body',
      content: {
        title: 'Title and body',
        body: ['Lead with the idea that matters most', 'Support it with two or three points', {text: 'Keep each point short', level: 1}, 'Close with the next step'],
      },
    },
    {
      layout: 'two',
      content: {
        title: 'Two columns',
        left: ['Before', 'Manual exports every week', 'Three tools to keep in sync'],
        right: ['After', 'One shared space', 'Everything updates on its own'],
      },
    },
    {layout: 'titleOnly', content: {title: 'Title only'}},
    {
      layout: 'oneColumn',
      content: {
        title: 'One column text',
        body: ['A single narrow column reads well for a short story, a quote or a definition, with room around it to breathe.'],
      },
    },
    {layout: 'mainPoint', content: {title: 'One idea per slide makes every slide easier to remember.'}},
    {
      layout: 'sectionDescription',
      content: {title: 'Section title', subtitle: 'And a short description of the section', body: ['The right side holds the detail: a list, a paragraph or a figure.']},
    },
    {layout: 'caption', content: {body: 'A caption sits at the bottom, under a full-bleed picture'}},
    {layout: 'bigNumber', content: {title: '72%', body: 'of teams share their decks before the meeting'}},
    {layout: 'blank'},
  ];
}

function swatch(theme) {
  const c = theme.colors;
  return {
    background: theme.dark ? c.dk1 : c.lt1,
    text: theme.dark ? c.lt1 : c.dk1,
    accents: [c.accent1, c.accent2, c.accent3, c.accent4, c.accent5, c.accent6],
  };
}

function allThemesGen() {
  const tools = join(documentServer, 'server/tools');
  const exe = ['allthemesgen.exe', 'allthemesgen'].map(name => join(tools, name)).find(existsSync);
  if (!exe) throw new Error(`allthemesgen not found in ${tools} (pass --engine <documentserver dir>)`);
  return exe;
}

function compileOne(source, work, env) {
  const converter = join(documentServer, 'server/FileConverter/bin');
  mkdirSync(join(work, 't/src'), {recursive: true});
  mkdirSync(join(work, 'i'), {recursive: true});
  writeFileSync(join(work, 't/src', source.file), source.bytes);
  const run = spawnSync(allThemesGen(), [`--converter-dir=${converter}`, `--src=${join(work, 't')}`, `--output=${join(work, 'i')}`], {env, encoding: 'utf8'});
  const bin = join(work, 't/theme1/theme.bin');
  if (!existsSync(bin)) throw new Error(`allthemesgen wrote no theme.bin for ${source.file}: ${run.stdout}${run.stderr}`);
  return bin;
}

function compile(sources) {
  const converter = join(documentServer, 'server/FileConverter/bin');
  const env = {...process.env};
  const pathKey = Object.keys(env).find(k => k.toLowerCase() === 'path') ?? 'PATH';
  env[pathKey] = `${converter}${process.platform === 'win32' ? ';' : ':'}${env[pathKey] ?? ''}`;
  env.LD_LIBRARY_PATH = `${converter}${env.LD_LIBRARY_PATH ? ':' + env.LD_LIBRARY_PATH : ''}`;

  const root = mkdtempSync(join(tmpdir(), 'dt-'));
  try {
    const bins = sources.map((source, i) => readFileSync(compileOne(source, join(root, String(i)), env)));
    for (const entry of readdirSync(publicThemes, {withFileTypes: true})) {
      if (entry.isDirectory() && /^theme\d+$/.test(entry.name)) rmSync(join(publicThemes, entry.name), {recursive: true});
    }
    bins.forEach((bin, i) => {
      mkdirSync(join(publicThemes, `theme${i + 1}`), {recursive: true});
      writeFileSync(join(publicThemes, `theme${i + 1}/theme.bin`), bin);
    });
  } finally {
    rmSync(root, {recursive: true, force: true});
  }
}

const HEADER = `/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: the presentation themes.
 *
 * This program is a free software product. You can redistribute it and/or
 * modify it under the terms of the GNU Affero General Public License (AGPL)
 * version 3 as published by the Free Software Foundation, together with the
 * additional terms provided in the LICENSE file. It is distributed WITHOUT
 * ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or
 * FITNESS FOR A PARTICULAR PURPOSE. See the NOTICE file.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
`;

function manifest() {
  const entries = THEMES.map((theme, index) => ({
    id: theme.id,
    name: theme.name,
    index,
    dark: theme.dark,
    fonts: {heading: theme.fonts.major, body: theme.fonts.minor},
    colors: swatch(theme),
    thumbnail: `thumbs/${theme.id}.webp`,
  }));
  return (
    HEADER +
    `AscCommon.g_defaultThemes = ${JSON.stringify(THEMES.map(t => t.name))};\n` +
    `window.DocsThemes = ${JSON.stringify(entries, null, 2)};\n`
  );
}

function main() {
  mkdirSync(join(out, 'pptx'), {recursive: true});
  mkdirSync(publicThemes, {recursive: true});
  const sources = THEMES.map((theme, i) => {
    writeFileSync(join(out, 'pptx', `${theme.id}.pptx`), buildPptx(theme, sampleSlides(theme)));
    return {file: `${String(i + 1).padStart(2, '0')}_${theme.id}.pptx`, bytes: buildPptx(theme)};
  });

  if (template) {
    mkdirSync(dirname(resolve(template)), {recursive: true});
    writeFileSync(resolve(template), buildPptx(THEMES.find(t => t.id === 'drime-light'), [{layout: 'title'}]));
  }

  if (!skipCompile) compile(sources);
  writeFileSync(join(publicThemes, 'themes.js'), manifest());
  console.log(`${THEMES.length} themes: decks in ${join(out, 'pptx')}, engine themes in ${publicThemes}${skipCompile ? ' (not compiled)' : ''}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
