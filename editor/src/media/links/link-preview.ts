import {useEffect, useState} from 'react';
import type {DocsLinkPreview} from '../../host';
import {useEngine} from '../../engine/engine-context';

const previews = new Map<string, Promise<DocsLinkPreview | null>>();

const isWebLink = (url: string) => /^https?:\/\/[^\s/]/i.test(url.trim());

export function linkParts(url: string) {
  const text = url.trim();
  if (/^mailto:/i.test(text)) {
    const address = decodeURIComponent(text.slice(7).split('?')[0]);
    return {kind: 'mail' as const, host: address, short: address};
  }
  try {
    const parsed = new URL(text);
    const host = parsed.hostname.replace(/^www\./i, '');
    const path = `${parsed.pathname}${parsed.search}`.replace(/\/$/, '');
    return {kind: isWebLink(text) ? ('web' as const) : ('other' as const), host, short: `${host}${path === '/' ? '' : path}`};
  } catch {
    return {kind: 'other' as const, host: text, short: text};
  }
}

export function useLinkPreview(url: string) {
  const engine = useEngine();
  const [preview, setPreview] = useState<{url: string; value: DocsLinkPreview | null} | null>(null);
  useEffect(() => {
    const load = engine.host.links?.preview;
    if (!load || !isWebLink(url)) return;
    let live = true;
    const key = `${engine.fileId}\n${url}`;
    let request = previews.get(key);
    if (!request) {
      request = load(url, engine.fileId).catch(() => null);
      previews.set(key, request);
    }
    void request.then(value => live && setPreview({url, value}));
    return () => {
      live = false;
    };
  }, [engine, url]);
  return preview && preview.url === url ? preview.value : null;
}
