#!/usr/bin/env node
import {createHmac, timingSafeEqual} from 'node:crypto';
import {createReadStream, existsSync, mkdirSync, statSync, writeFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {basename, dirname, extname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const engineRoot = process.env.ENGINE_ROOT ?? join(here, '../../.engine');
const port = Number(process.env.HARNESS_PORT ?? 8110);
const listenHosts = (process.env.HARNESS_HOST ?? '127.0.0.1').split(',').map(host => host.trim()).filter(Boolean);
const selfUrl = process.env.HARNESS_PUBLIC_URL ?? `http://127.0.0.1:${port}`;
const secret = process.env.JWT_SECRET;
if (!secret) throw new Error('Set JWT_SECRET to the secret of the Document Server, as in dev/docker/compose.yaml.');

const docsDir = join(engineRoot, 'runtime/harness/docs');
mkdirSync(docsDir, {recursive: true});

const b64 = input => Buffer.from(input).toString('base64url');
function signJwt(payload) {
  const head = b64(JSON.stringify({alg: 'HS256', typ: 'JWT'}));
  const body = b64(JSON.stringify(payload));
  const mac = createHmac('sha256', secret).update(`${head}.${body}`).digest('base64url');
  return `${head}.${body}.${mac}`;
}
function verifyJwt(token) {
  const [head, body, mac = ''] = String(token).split('.');
  const expected = createHmac('sha256', secret).update(`${head}.${body}`).digest();
  const given = Buffer.from(mac, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return JSON.parse(Buffer.from(body, 'base64url').toString());
}

const DOCUMENT_TYPES = {
  docx: 'word',
  doc: 'word',
  odt: 'word',
  rtf: 'word',
  txt: 'word',
  xlsx: 'cell',
  xlsm: 'cell',
  xls: 'cell',
  ods: 'cell',
  pptx: 'slide',
  ppt: 'slide',
  odp: 'slide',
  ppsx: 'slide',
  potx: 'slide',
};

function buildConfig(name, url) {
  const file = join(docsDir, basename(name));
  const extension = extname(name).slice(1).toLowerCase();
  const generation = url.searchParams.get('generation') ?? '';
  const key = `h_${Buffer.from(name).toString('hex')}_${Math.round(statSync(file).mtimeMs)}${generation}`;
  const userId = url.searchParams.get('user') ?? '1';
  const mode = url.searchParams.get('mode') === 'view' ? 'view' : 'edit';
  const canEdit = mode === 'edit';
  const config = {
    document: {
      fileType: extension,
      key,
      title: name,
      url: `${selfUrl}/docs/${encodeURIComponent(name)}`,
      permissions: {
        edit: canEdit,
        review: canEdit,
        comment: true,
        download: true,
        print: true,
        copy: true,
        chat: true,
        fillForms: canEdit,
        modifyContentControl: canEdit,
        protect: canEdit,
        deleteCommentAuthorOnly: false,
        editCommentAuthorOnly: false,
      },
    },
    documentType: DOCUMENT_TYPES[extension] ?? 'word',
    editorConfig: {
      callbackUrl: `${selfUrl}/callback?name=${encodeURIComponent(name)}`,
      lang: url.searchParams.get('lang') ?? 'en',
      mode,
      user: {id: `harness-${userId}`, name: url.searchParams.get('name') ?? `Harness User ${userId}`, group: '', image: ''},
      coEditing: {mode: 'fast', change: true},
    },
  };
  config.token = signJwt(config);
  return config;
}

const send = (res, status, body, type = 'application/json') => {
  res.writeHead(status, {'content-type': type, 'access-control-allow-origin': '*', 'cache-control': 'no-store'});
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};

function readBytes(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', c => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

const readBody = async req => (await readBytes(req)).toString();

async function handle(req, res) {
  const url = new URL(req.url, selfUrl);
  try {
    if (url.pathname.startsWith('/docs/')) {
      const name = basename(decodeURIComponent(url.pathname.slice(6)));
      const file = join(docsDir, name);
      if (!existsSync(file)) return send(res, 404, {error: 'not found'});
      res.writeHead(200, {'content-type': 'application/octet-stream', 'content-length': statSync(file).size});
      return createReadStream(file).pipe(res);
    }
    if (url.pathname.startsWith('/config/')) {
      const name = basename(decodeURIComponent(url.pathname.slice(8)));
      if (!existsSync(join(docsDir, name))) return send(res, 404, {error: 'not found'});
      return send(res, 200, buildConfig(name, url));
    }
    if (url.pathname === '/callback' && req.method === 'POST') {
      const raw = await readBody(req);
      const header = String(req.headers.authorization ?? '').replace(/^Bearer /i, '');
      const verified = verifyJwt(header);
      if (!verified) return send(res, 403, {error: 1});
      const body = JSON.parse(raw);
      if ((body.status === 2 || body.status === 6) && body.url) {
        const response = await fetch(body.url);
        const bytes = Buffer.from(await response.arrayBuffer());
        writeFileSync(join(docsDir, basename(url.searchParams.get('name'))), bytes);
        console.log(`saved ${url.searchParams.get('name')} (${bytes.length} bytes)`);
      }
      return send(res, 200, {error: 0});
    }
    send(res, 404, {error: 'not found'});
  } catch (error) {
    console.error(error);
    send(res, 500, {error: String(error)});
  }
}

console.log(`harness on ${selfUrl}: local development only, no authentication, open CORS`);
for (const host of listenHosts) {
  createServer(handle).listen(port, host, () => {
    console.log(`listening on ${host}:${port}`);
    if (!['127.0.0.1', 'localhost', '::1'].includes(host)) console.warn(`harness reachable beyond this machine on ${host}: never expose it to a network you do not control`);
  });
}
