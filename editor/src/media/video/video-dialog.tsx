import {useEffect, useMemo, useRef, useState} from 'react';
import clsx from 'clsx';
import {LinkChainIcon, VideoIcon} from '@drime-docs/icons';
import {Button, Dialog, DialogBody, DialogFooter, DialogHeader, Skeleton, TextField, useDialogContext} from '../../ui';
import {message, Trans, useTrans} from '../../i18n';
import {useEngine} from '../../engine/engine-context';
import {STORAGE_VIDEO_PROVIDER, type DocsVideo, type VideoProvider, type VideoProviderId} from '../../host/docs-host';

type Lookup = {status: 'idle'} | {status: 'loading'; url: string} | {status: 'ready'; url: string; video: DocsVideo} | {status: 'failed'; url: string};

function useDebounced<T>(value: T, ms: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), ms);
    return () => window.clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

function ProviderChip({provider, active, onPress}: {provider: VideoProvider; active: boolean; onPress: () => void}) {
  return (
    <button
      type="button"
      onClick={onPress}
      data-video-provider={provider.id}
      aria-pressed={active}
      className={clsx(
        'docs-press inline-flex h-32 items-center gap-6 rounded-lg px-10 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary/40',
        active ? 'bg-selected text-main' : 'text-muted hover:bg-hover hover:text-main',
      )}
    >
      {provider.icon && <span className="flex h-16 w-16 flex-shrink-0 items-center justify-center [&>svg]:h-16 [&>svg]:w-16">{provider.icon}</span>}
      {provider.name}
    </button>
  );
}

function Preview({lookup, provider, providers, canPick}: {lookup: Lookup; provider: VideoProvider | undefined; providers: VideoProvider[]; canPick: boolean}) {
  const [loaded, setLoaded] = useState('');
  if (lookup.status === 'idle') {
    const names = providers.filter(item => !canPick || item.id !== STORAGE_VIDEO_PROVIDER).map(item => item.name).join(', ');
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center gap-10 rounded-xl bg-alt px-24 text-center" data-video-preview="idle">
        <span className="flex h-44 w-44 items-center justify-center rounded-full bg-paper text-muted shadow-sm">
          <VideoIcon size="md" />
        </span>
        <p className="max-w-[340px] text-sm text-muted">
          {canPick ? (
            <Trans message="Paste a link from :providers, or pick a video from your storage." values={{providers: names}} />
          ) : (
            <Trans message="Paste a link from :providers." values={{providers: names}} />
          )}
        </p>
      </div>
    );
  }
  if (lookup.status === 'failed') {
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center gap-8 rounded-xl bg-alt px-24 text-center" data-video-preview="failed">
        <p className="text-sm font-medium text-main">
          <Trans message="This video can't be added" />
        </p>
        <p className="max-w-[340px] text-sm text-muted">
          <Trans message="Check that the link is right and that the video is public or shared with you." />
        </p>
      </div>
    );
  }
  const video = lookup.status === 'ready' ? lookup.video : null;
  const ready = !!video && loaded === video.poster;
  return (
    <figure className="relative w-full overflow-hidden rounded-xl bg-alt" data-video-preview={lookup.status}>
      <div className="relative aspect-video w-full">
        {(!ready || !video) && <Skeleton variant="rect" size="h-full w-full" radius="rounded-none" className="absolute inset-0" />}
        {video && (
          <img
            key={video.poster}
            src={video.poster}
            alt=""
            draggable={false}
            onLoad={() => setLoaded(video.poster)}
            className={clsx('absolute inset-0 h-full w-full object-cover transition-opacity duration-200', ready ? 'opacity-100' : 'opacity-0')}
          />
        )}
      </div>
      <figcaption className="flex min-h-44 items-center gap-10 px-12 py-8">
        {provider?.icon && <span className="flex h-20 w-20 flex-shrink-0 items-center justify-center [&>svg]:h-20 [&>svg]:w-20">{provider.icon}</span>}
        <span className="min-w-0 flex-auto">
          <span className="block truncate text-sm font-medium text-main" data-video-title>
            {video ? video.title || provider?.name : <Skeleton variant="text" size="h-16 w-2/3" />}
          </span>
          {provider && <span className="block truncate text-xs text-muted">{provider.name}</span>}
        </span>
      </figcaption>
    </figure>
  );
}

const PICK_FROM_STORAGE = 'pick-from-storage';

export function InsertVideoDialog({initialUrl = '', initialVideo = null}: {initialUrl?: string; initialVideo?: DocsVideo | null}) {
  const {close, formId} = useDialogContext();
  const {trans} = useTrans();
  const {host} = useEngine();
  const videos = host.videos!;
  const [url, setUrl] = useState(initialVideo?.url ?? initialUrl);
  const [picked, setPicked] = useState<DocsVideo | null>(initialVideo);
  const [lookup, setLookup] = useState<Lookup>({status: 'idle'});
  const [placeholder, setPlaceholder] = useState<VideoProviderId | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const value = url.trim();
  const detected = useMemo(() => (value ? videos.detect(value) : null), [value, videos]);
  const debounced = useDebounced(value, 300);
  const providerId = picked?.provider ?? detected;
  const provider = videos.providers.find(item => item.id === providerId);

  useEffect(() => {
    if (picked) return;
    if (!debounced || !videos.detect(debounced)) {
      setLookup({status: 'idle'});
      return;
    }
    let cancelled = false;
    setLookup({status: 'loading', url: debounced});
    videos.resolve(debounced).then(
      video => !cancelled && setLookup({status: 'ready', url: debounced, video}),
      () => !cancelled && setLookup({status: 'failed', url: debounced}),
    );
    return () => {
      cancelled = true;
    };
  }, [debounced, picked, videos]);

  const shown: Lookup = picked ? {status: 'ready', url: picked.url, video: picked} : value && detected && lookup.status === 'idle' ? {status: 'loading', url: value} : lookup;
  const ready = shown.status === 'ready' && (picked || shown.url === value) ? shown.video : null;
  const invalid = !!value && !detected && !picked;

  const example = videos.providers.find(item => item.id === placeholder)?.example;

  return (
    <Dialog size="md">
      <DialogHeader>
        <Trans message="Insert video" />
      </DialogHeader>
      <DialogBody className="flex flex-col gap-16">
        <form
          id={formId}
          onSubmit={event => {
            event.preventDefault();
            if (ready) close(ready);
          }}
        >
          <TextField
            autoFocus
            inputRef={input}
            label={<Trans message="Video link" />}
            placeholder={example ?? trans(message('Paste a link to a video'))}
            value={url}
            invalid={invalid}
            errorMessage={invalid ? <Trans message="Paste a link to a video from one of the services below" /> : undefined}
            startAdornment={<LinkChainIcon size="sm" />}
            onChange={event => {
              setUrl(event.target.value);
              setPicked(null);
            }}
            data-video-url
          />
        </form>
        <div className="-mx-4 flex flex-wrap gap-4" role="group" aria-label={trans(message('Video services'))}>
          {videos.providers.map(item => (
            <ProviderChip
              key={item.id}
              provider={item}
              active={item.id === providerId}
              onPress={() => {
                if (item.id === STORAGE_VIDEO_PROVIDER && videos.pick) {
                  close(PICK_FROM_STORAGE);
                  return;
                }
                setPlaceholder(item.id);
                input.current?.focus();
              }}
            />
          ))}
        </div>
        <Preview lookup={shown} provider={provider} providers={videos.providers} canPick={!!videos.pick} />
      </DialogBody>
      <DialogFooter>
        <Button onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button type="submit" form={formId} variant="flat" color="primary" disabled={!ready} data-video-insert>
          <Trans message="Insert" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
