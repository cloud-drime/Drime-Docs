import {message, MessageDescriptor} from '../../i18n';
import {useDocsHost} from '../../host';
import type {DocsHost} from '../../host';
import type {OfficeCommand} from '../../commands/command';

const STORAGE = message('Storage');
const EDITOR = message('Document editor');

const translated = (host: DocsHost, fallback: MessageDescriptor) => host.translate?.(fallback) ?? fallback.message;

export const storageNameOf = (host: DocsHost) => host.brand?.storageName ?? translated(host, STORAGE);

const brandNameOf = (host: DocsHost) => host.brand?.name ?? translated(host, EDITOR);

export const useStorageName = () => storageNameOf(useDocsHost());

export const useBrandName = () => brandNameOf(useDocsHost());

function StorageName() {
  return <>{useStorageName()}</>;
}

function BrandName() {
  return <>{useBrandName()}</>;
}

export const brandedLabel = (label: MessageDescriptor): MessageDescriptor => ({...label, values: {...label.values, storage: <StorageName />, name: <BrandName />}});

function useBrandedLabel(label: MessageDescriptor): MessageDescriptor {
  const host = useDocsHost();
  return {...label, values: {...label.values, storage: storageNameOf(host), name: brandNameOf(host)}};
}

export function branded(command: OfficeCommand): OfficeCommand {
  const useBase = command.useCommandState ?? (() => ({}));
  return {
    ...command,
    label: brandedLabel(command.label),
    useCommandState: () => ({...useBase(), label: useBrandedLabel(command.label)}),
  };
}
