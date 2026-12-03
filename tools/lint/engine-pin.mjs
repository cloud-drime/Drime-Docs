#!/usr/bin/env node
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const read = path => readFileSync(fileURLToPath(new URL(`../../${path}`, import.meta.url)), 'utf8');
const pinned = JSON.parse(read('upstream.lock.json')).image;
const composed = /^\s*image:\s*(\S+)\s*$/m.exec(read('dev/docker/compose.yaml'))?.[1];

if (!/@sha256:[0-9a-f]{64}$/.test(pinned ?? '')) {
  console.error(`upstream.lock.json must pin the engine image by digest, found ${pinned}.`);
  process.exit(1);
}
if (composed !== pinned) {
  console.error(`dev/docker/compose.yaml runs ${composed}, but upstream.lock.json pins ${pinned}.`);
  process.exit(1);
}
console.log(`Engine pin check passed: ${pinned}.`);
