import {useEffect, useState} from 'react';
import clsx from 'clsx';
import {message, type MessageDescriptor, Trans} from '../i18n';
import {useDocsHost} from '../host';
import {Button} from '../ui';
import {useEngine, useEngineValue} from '../engine/engine-context';
import {Loader} from './loader';

const NOT_LOADED = message('This file could not be loaded.');

const REASONS: Record<string, MessageDescriptor> = {
  ConvertationOpenFormat: message('The content of this file does not match its extension.'),
  ConvertationOpenLimitError: message('This file is too large for the editor.'),
  ConvertationTimeout: message('The conversion took too long and was stopped. Try again.'),
  DirectUrl: message('This document could not be reached at its address.'),
  DownloadError: message('The editor could not fetch this file. Try again.'),
  VKeyEncrypt: NOT_LOADED,
  KeyExpire: NOT_LOADED,
  SessionToken: NOT_LOADED,
  AccessDeny: NOT_LOADED,
};

const DAMAGED = message('This file could not be opened. It may be damaged.');

export function OpenState({className}: {className?: string}) {
  const engine = useEngine();
  const host = useDocsHost();
  const [fileFailure, setFailure] = useState<string | null>(null);
  const [askingPassword, setAskingPassword] = useState(false);
  const bootFailed = useEngineValue('docs:engine-status', args => args[0] === 'failed', false);
  const failure = fileFailure !== null ? (REASONS[fileFailure] ?? DAMAGED) : bootFailed ? NOT_LOADED : null;

  useEffect(
    () =>
      engine.client.onLifecycle(raw => {
        const event = raw as unknown as {type: string; name?: string; critical?: boolean};
        if (event.type === 'file:error' && event.critical) setFailure(String(event.name ?? ''));
        else if (event.type === 'file:password-required') setAskingPassword(true);
        else if (event.type === 'progress') setAskingPassword(false);
      }),
    [engine],
  );

  const storage = host.brand?.storageName;
  const openHome = host.navigation.openHome;

  return (
    <div className={clsx('absolute inset-0 flex items-center justify-center', className)}>
      {failure === null ? (
        !askingPassword && <Loader size="md" />
      ) : (
        <div role="alert" className="flex max-w-[420px] flex-col items-center gap-16 px-24 text-center">
          <p className="text-base font-semibold text-main">
            <Trans {...failure} />
          </p>
          <div className="flex items-center gap-8">
            {openHome && (
              <Button variant="outline" onClick={() => openHome()}>
                <Trans {...(storage ? message('Back to :storage', {values: {storage}}) : message('Home'))} />
              </Button>
            )}
            <Button variant="flat" color="primary" onClick={() => location.reload()}>
              <Trans message="Try again" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
