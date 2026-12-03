import {existsSync, readFileSync, statSync} from 'node:fs';
import {createServer} from 'node:http';
import {dirname, extname, join, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), 'dist');
const port = Number(process.env.DEMO_PORT ?? 8121);
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
};

function filePath(url) {
  try {
    const path = decodeURIComponent(new URL(url, 'http://local').pathname);
    return join(root, path.endsWith('/') ? `${path}index.html` : path);
  } catch {
    return null;
  }
}

createServer((request, response) => {
  const file = filePath(request.url);
  if (!file || !file.startsWith(root + sep) || !existsSync(file) || !statSync(file).isFile()) {
    response.writeHead(404);
    return response.end('Not found');
  }
  response.writeHead(200, {'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store'});
  response.end(readFileSync(file));
}).listen(port, '127.0.0.1', () => console.log(`Demo on http://127.0.0.1:${port}/?doc=<file in the harness>`));
