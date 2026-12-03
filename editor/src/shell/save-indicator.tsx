import {CSSProperties, useEffect, useRef, useState} from 'react';
import clsx from 'clsx';
import {message, MessageDescriptor, Trans, useTrans} from '../i18n';
import {Tooltip} from '../ui';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error' | 'offline';

const LABELS: Record<SaveStatus, MessageDescriptor> = {
  idle: message('All changes saved'),
  saved: message('All changes saved'),
  saving: message('Saving…'),
  offline: message('Offline'),
  error: message('Not saved'),
};
const RETRY_LABEL = message('Not saved. Click to try again.');

const MIN_SPIN_MS = 800;

function useShownStatus(status: SaveStatus): SaveStatus {
  const [shown, setShown] = useState(status);
  const spunAt = useRef(0);
  useEffect(() => {
    if (status === 'saving') {
      spunAt.current = Date.now();
      setShown(status);
      return;
    }
    const wait = spunAt.current + MIN_SPIN_MS - Date.now();
    if (wait <= 0) {
      setShown(status);
      return;
    }
    const timer = window.setTimeout(() => setShown(status), wait);
    return () => window.clearTimeout(timer);
  }, [status]);
  return shown;
}

const CLOUD = 'M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z';
const STROKE = {stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none'} as const;

function Spinner({spinning}: {spinning: boolean}) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden className={clsx('text-primary', spinning && 'motion-safe:animate-spin')}>
      <circle cx="10" cy="10" r="7.5" fill="none" strokeWidth={2} style={{stroke: 'rgb(var(--docs-fg-base) / 0.12)'}} />
      <circle cx="10" cy="10" r="7.5" {...STROKE} strokeWidth={2} strokeDasharray="13 47.2" />
    </svg>
  );
}

function Cloud({status}: {status: SaveStatus}) {
  const problem = status === 'error' || status === 'offline';
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      aria-hidden
      className={clsx('transition-colors duration-150', status === 'error' ? 'text-danger' : 'text-muted group-hover:text-main')}
    >
      <path d={CLOUD} {...STROKE} />
      {problem ? (
        <>
          <path d="M12.5 11.4v3" {...STROKE} />
          <circle cx="12.5" cy="16.9" r=".9" fill="currentColor" />
        </>
      ) : (
        <path d="m9.9 14.4 1.7 1.7 3.3-3.6" {...STROKE} className="docs-draw-path" data-checked={status !== 'saving'} style={{'--check-len': 8} as CSSProperties} />
      )}
    </svg>
  );
}

export function SaveIndicator({status, onRetry}: {status: SaveStatus; onRetry?: () => void}) {
  const {trans} = useTrans();
  const shown = useShownStatus(status);
  const retryable = shown === 'error' && !!onRetry;
  const label = retryable ? RETRY_LABEL : LABELS[shown];
  const className = 'group flex h-32 w-32 flex-shrink-0 items-center justify-center rounded-lg outline-none transition-colors duration-150 hover:bg-hover';
  const glyph = (
    <span className="docs-icon-swap" data-state={shown === 'saving' ? 'a' : 'b'}>
      <span className="docs-icon" data-icon="a">
        <Spinner spinning={shown === 'saving'} />
      </span>
      <span className="docs-icon" data-icon="b">
        <Cloud status={shown} />
      </span>
    </span>
  );
  return (
    <span role="status" data-save-state={shown} data-save-indicator="" className="flex">
      <span className="sr-only">
        <Trans {...label} />
      </span>
      <Tooltip label={<Trans {...label} />} placement="bottom">
        {retryable ? (
          <button type="button" aria-label={trans(label)} className={clsx(className, 'focus-visible:ring-2 focus-visible:ring-primary/40')} onClick={onRetry}>
            {glyph}
          </button>
        ) : (
          <span aria-hidden className={className}>
            {glyph}
          </span>
        )}
      </Tooltip>
    </span>
  );
}
