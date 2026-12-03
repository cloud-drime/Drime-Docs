import {useEffect, useRef, useState} from 'react';
import {message} from '../i18n';
import {toast} from '../ui';
import {useEngine} from '../engine/engine-context';
import {useEditorMode} from '../commands/command-context';

export type Place = Record<string, string>;

const SEARCH_KEYS = ['gid'];
const HASH_KEYS = ['gid', 'range', 'slide', 'heading', 'bookmark'];

export function nameHash(text: string): number {
  let hash = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(text)) hash = Math.imul(hash ^ byte, 0x01000193) >>> 0;
  return hash;
}

function decode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

const keyOf = (part: string) => decode(part.split('=')[0]);

function owned(raw: string, keys: string[]): [string, string][] {
  return raw
    .split('&')
    .filter(part => keys.includes(keyOf(part)))
    .map(part => [keyOf(part), decode(part.slice(part.indexOf('=') + 1 || part.length))]);
}

function rewrite(raw: string, keys: string[], next: Place): string {
  const kept = raw.split('&').filter(part => part && !keys.includes(keyOf(part)));
  const added = Object.entries(next).map(([key, value]) => `${key}=${encodeURIComponent(value).replace(/%3A/gi, ':')}`);
  return [...kept, ...added].join('&');
}

export function readPlace(): Place {
  const {search, hash} = window.location;
  return Object.fromEntries([...owned(search.slice(1), SEARCH_KEYS), ...owned(hash.slice(1), HASH_KEYS)]);
}

function placeUrl(search: Place, hash: Place): string {
  const {origin, pathname} = window.location;
  const query = rewrite(window.location.search.slice(1), SEARCH_KEYS, search);
  const fragment = rewrite(window.location.hash.slice(1), HASH_KEYS, hash);
  return `${origin}${pathname}${query ? `?${query}` : ''}${fragment ? `#${fragment}` : ''}`;
}

export function showPlace(search: Place, hash: Place) {
  const url = placeUrl(search, hash);
  if (url !== window.location.href) window.history.replaceState(window.history.state, '', url);
}

async function writeLink(url: Promise<string>) {
  try {
    if (typeof ClipboardItem === 'undefined' || !navigator.clipboard.write) await navigator.clipboard.writeText(await url);
    else await navigator.clipboard.write([new ClipboardItem({'text/plain': url.then(text => new Blob([text], {type: 'text/plain'}))})]);
    toast(message('Link copied'));
  } catch {
    toast.danger(message('Could not copy the link'));
  }
}

export const copyPlaceLink = (search: Place, hash: Place) => writeLink(Promise.resolve(placeUrl(search, hash)));

export const copyPendingLink = (pending: Promise<[Place, Place]>) => writeLink(pending.then(([search, hash]) => placeUrl(search, hash)));

export function usePlaceTarget(go: (place: Place) => unknown): boolean {
  const engine = useEngine();
  const latest = useRef(go);
  latest.current = go;
  const [settled, setSettled] = useState(false);
  const editing = useEditorMode() === 'edit';

  useEffect(() => {
    let run = 0;
    let timer = 0;
    const ready = () => engine.store.get('docs:engine-status')?.[0] === 'ready';
    const apply = () => {
      const current = ++run;
      setSettled(false);
      void Promise.resolve()
        .then(() => latest.current(readPlace()))
        .catch(error => console.error(error))
        .then(() => current === run && setSettled(true));
    };
    const onStatus = () => {
      if (ready()) return apply();
      run++;
      setSettled(false);
    };
    const onNavigate = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => ready() && apply(), 0);
    };
    if (ready()) apply();
    const off = engine.store.subscribe('docs:engine-status', onStatus);
    window.addEventListener('hashchange', onNavigate);
    window.addEventListener('popstate', onNavigate);
    return () => {
      run++;
      off();
      window.clearTimeout(timer);
      window.removeEventListener('hashchange', onNavigate);
      window.removeEventListener('popstate', onNavigate);
    };
  }, [engine]);

  useEffect(() => {
    if (settled) void engine.client.host('placesMode', editing).catch(() => {});
  }, [engine, settled, editing]);

  return settled;
}
