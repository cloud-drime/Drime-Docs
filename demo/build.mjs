import {execFileSync} from 'node:child_process';
import {copyFileSync, mkdirSync, rmSync} from 'node:fs';
import {createRequire} from 'node:module';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'dist');
const release = process.argv.includes('--release');
const require = createRequire(import.meta.url);

rmSync(out, {recursive: true, force: true});
mkdirSync(out, {recursive: true});

await build({
  entryPoints: [join(here, 'main.tsx')],
  bundle: true,
  format: 'esm',
  splitting: true,
  outdir: out,
  minify: release,
  target: 'es2022',
  jsx: 'automatic',
  loader: {'.woff2': 'file', '.woff': 'file', '.ttf': 'file'},
  assetNames: 'assets/[name]-[hash]',
  logLevel: 'warning',
  define: {
    'process.env.NODE_ENV': release ? '"production"' : '"development"',
    ENGINE_URL: JSON.stringify(process.env.ENGINE_URL ?? 'http://127.0.0.1:8100'),
    HARNESS_URL: JSON.stringify(process.env.HARNESS_URL ?? 'http://127.0.0.1:8110'),
  },
});

const tailwind = join(dirname(require.resolve('tailwindcss/package.json')), 'lib/cli.js');
execFileSync(process.execPath, [tailwind, '-c', join(here, 'tailwind.config.cjs'), '-i', join(here, 'tailwind.css'), '-o', join(out, 'tw.css'), ...(release ? ['--minify'] : [])], {stdio: 'ignore'});
copyFileSync(join(here, 'index.html'), join(out, 'index.html'));
console.log('Built demo/dist. Serve it with: npm run demo');
