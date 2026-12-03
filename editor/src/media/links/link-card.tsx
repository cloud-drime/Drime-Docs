import {type ReactNode, useEffect, useState} from 'react';
import {CopyLineIcon, GlobeIcon, LinkIcon, MailIcon, PencilLineIcon, UnlinkIcon} from '@drime-docs/icons';
import {message, type MessageDescriptor, Trans, useTrans} from '../../i18n';
import {toast, Tooltip} from '../../ui';
import {PILL_BUTTON} from '../../shell/floating-pill';
import {linkParts, useLinkPreview} from './link-preview';

export interface LinkCardProps {
  url: string;
  label?: ReactNode;
  editable: boolean;
  onOpen(): void;
  onEdit?(): void;
  onRemove?(): void;
}

function CardAction({label, icon, onClick, name}: {label: MessageDescriptor; icon: ReactNode; onClick(): void; name: string}) {
  const {trans} = useTrans();
  return (
    <Tooltip label={<Trans {...label} />} placement="top" delay={150} offset={6}>
      <button type="button" aria-label={trans(label)} data-link-action={name} className={PILL_BUTTON} onMouseDown={event => event.preventDefault()} onClick={onClick}>
        {icon}
      </button>
    </Tooltip>
  );
}

function Favicon({src, kind}: {src: string; kind: string}) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [src]);
  if (src && !broken) return <img src={src} alt="" className="h-16 w-16 rounded-[3px] object-contain" data-link-favicon onError={() => setBroken(true)} />;
  if (kind === 'mail') return <MailIcon size="sm" />;
  if (kind === 'web') return <GlobeIcon size="sm" />;
  return <LinkIcon size="sm" />;
}

function Thumbnail({src}: {src: string}) {
  const [state, setState] = useState<'loading' | 'shown' | 'broken'>('loading');
  useEffect(() => setState('loading'), [src]);
  if (state === 'broken') return null;
  return (
    <div className="px-6 pb-6" hidden={state === 'loading'}>
      <img
        src={src}
        alt=""
        data-link-thumbnail
        className="block max-h-[180px] w-full rounded-xl border border-divider object-cover"
        onLoad={() => setState('shown')}
        onError={() => setState('broken')}
      />
    </div>
  );
}

export function LinkCard({url, label, editable, onOpen, onEdit, onRemove}: LinkCardProps) {
  const {trans} = useTrans();
  const parts = linkParts(url);
  const preview = useLinkPreview(url);
  const internal = label !== undefined;
  const title = internal ? label : preview?.title || parts.short;
  const subtitle = !internal && preview?.title ? parts.short : null;

  const copy = () => {
    void navigator.clipboard
      .writeText(url)
      .then(() => toast(message('Link copied')))
      .catch(() => toast.danger(message('Could not copy the link')));
  };

  return (
    <div className="w-[340px] max-w-[calc(100vw-16px)] overflow-hidden rounded-2xl border border-divider bg-paper text-main shadow-xl" data-link-card>
      <div className="flex items-center gap-8 py-5 pl-8 pr-5">
        <span className="flex h-32 w-32 flex-shrink-0 items-center justify-center rounded-lg bg-hover text-muted">
          <Favicon src={internal ? '' : preview?.favicon ?? ''} kind={internal ? 'internal' : parts.kind} />
        </span>
        <Tooltip label={<span className="block max-w-[320px] break-all">{internal ? title : url}</span>} placement="bottom" delay={300} offset={6}>
          <button
            type="button"
            data-link-open
            aria-label={trans(message('Open link'))}
            className="group min-w-0 flex-1 rounded-md py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            onMouseDown={event => event.preventDefault()}
            onClick={onOpen}
          >
            <span className="block truncate text-sm font-medium text-primary-dark group-hover:underline dark:text-primary" data-link-title>
              {title}
            </span>
            {subtitle && (
              <span className="block truncate text-xs text-muted" data-link-address>
                {subtitle}
              </span>
            )}
          </button>
        </Tooltip>
        <div className="flex flex-shrink-0 items-center gap-2">
          {!internal && <CardAction name="copy" label={message('Copy link')} icon={<CopyLineIcon size="sm" />} onClick={copy} />}
          {editable && onEdit && <CardAction name="edit" label={message('Edit link')} icon={<PencilLineIcon size="sm" />} onClick={onEdit} />}
          {editable && onRemove && <CardAction name="remove" label={message('Remove link')} icon={<UnlinkIcon size="sm" />} onClick={onRemove} />}
        </div>
      </div>
      {!internal && preview?.image && <Thumbnail src={preview.image} />}
    </div>
  );
}
