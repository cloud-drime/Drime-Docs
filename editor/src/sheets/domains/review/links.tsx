import {ConfirmationDialog, openExternal, toast} from '../../../ui';
import {message, Trans} from '../../../i18n';
import type {EngineHandle} from '../../../engine/engine-context';
import {openEngineDialog} from '../../../shell/engine-dialog';

export const URL_TYPE = {invalid: 0, http: 1, email: 2, unsafe: 3} as const;

export async function openLink(engine: EngineHandle, url: string, known?: number) {
  const type = known ?? (await engine.client.host<number>('cellLinkUrlType', url));
  if (!url || type === URL_TYPE.invalid) {
    toast.danger(message('This link does not lead anywhere. Edit it or remove it.'));
    return;
  }
  if (type === URL_TYPE.http || type === URL_TYPE.email) {
    openExternal(url);
    return;
  }
  const confirmed = await openEngineDialog(engine, ConfirmationDialog, {
    title: <Trans message="Open this link?" />,
    body: <Trans message="This location may be unsafe: :url. Only open links from sources you trust. Do you want to continue?" values={{url}} />,
    confirm: <Trans message="Open" />,
  });
  if (confirmed) openExternal(url);
}
