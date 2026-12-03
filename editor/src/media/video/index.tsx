import {useEffect} from 'react';
import {message, useTrans} from '../../i18n';
import {toast} from '../../ui';
import {useEngine, type EngineHandle} from '../../engine/engine-context';
import {lazyModule} from '../../shell/deferred';
import {openEngineDialog} from '../../shell/engine-dialog';
import type {DocsVideo} from '../../host/docs-host';
import {VideoPlayerLayer} from './video-player';
import {PasteVideoSuggestion, VideoHoverCard} from './video-suggestions';

export type VideoTarget = {kind: 'insert'} | {kind: 'placeholder'};

const videoDialog = lazyModule(() => import('./video-dialog').then(module => module.InsertVideoDialog));
const PICK_FROM_STORAGE = 'pick-from-storage';

export function preloadVideoDialog() {
  videoDialog.preload();
}

async function place(engine: EngineHandle, command: string, video: DocsVideo, target: VideoTarget) {
  const id = await engine.client.host<string | null>(command, video, target);
  if (!id) toast.danger(message("The video couldn't be added. Try again."));
  engine.focus();
  return id;
}

export async function insertVideo(engine: EngineHandle, command: string, target: VideoTarget = {kind: 'insert'}, initialUrl?: string) {
  const videos = engine.host.videos;
  if (!videos) return null;
  const Dialog = await videoDialog();
  let initialVideo: DocsVideo | null = null;
  for (;;) {
    const result = await openEngineDialog<{initialUrl?: string; initialVideo?: DocsVideo | null}, DocsVideo | typeof PICK_FROM_STORAGE>(engine, Dialog, {initialUrl, initialVideo});
    if (!result) return null;
    if (result !== PICK_FROM_STORAGE) return place(engine, command, result, target);
    initialVideo = (await videos.pick?.()) ?? initialVideo;
  }
}

export function VideoSupport({insertCommand, gifs = false, suggestions = false}: {insertCommand: string; gifs?: boolean; suggestions?: boolean}) {
  const engine = useEngine();
  const {trans} = useTrans();
  const videos = engine.host.videos;

  useEffect(() => {
    if (!videos) return;
    const send = () => {
      void engine.client.host('videoLabels', {play: trans(message('Play video'))}).catch(() => {});
      if (gifs) void engine.client.host('gifLayer', {labels: {play: trans(message('Play')), pause: trans(message('Pause'))}}).catch(() => {});
      void engine.client.host('videoPatterns', videos.providers.flatMap(provider => provider.patterns ?? [])).catch(() => {});
    };
    send();
    const offReady = engine.store.subscribe('docs:engine-status', send);
    const offLinks = engine.store.subscribe('media:links', () => {
      const links = (engine.store.get('media:links')?.[0] as string[] | undefined) ?? [];
      const kinds: Record<string, string> = {};
      links.forEach(link => {
        const provider = videos.detect(link);
        if (provider) kinds[link] = provider;
      });
      void engine.client.host('videoKinds', kinds).catch(() => {});
    });
    const offPaste = engine.store.subscribe('media:paste-url', () => {
      const pasted = engine.store.get('media:paste-url')?.[0] as {url: string} | undefined;
      if (!pasted || !videos.detect(pasted.url)) return;
      const id = `video-paste-${Date.now()}`;
      toast.loading(message('Adding the video…'), {id});
      videos.resolve(pasted.url).then(
        video => {
          toast.dismiss(id);
          void place(engine, insertCommand, video, {kind: 'insert'});
        },
        () => {
          toast.dismiss(id);
          void insertVideo(engine, insertCommand, {kind: 'insert'}, pasted.url);
        },
      );
    });
    return () => {
      offReady();
      offLinks();
      offPaste();
    };
  }, [engine, videos, trans, insertCommand, gifs]);

  if (!videos) return null;
  return (
    <>
      <VideoPlayerLayer />
      {suggestions && <PasteVideoSuggestion />}
      {suggestions && <VideoHoverCard />}
    </>
  );
}

export function playLinkedPicture(engine: EngineHandle, url: string, title?: string) {
  const provider = engine.host.videos?.detect(url);
  if (!provider) return false;
  void engine.client.host('videoPlay', {url, provider, title}).catch(() => {});
  return true;
}
