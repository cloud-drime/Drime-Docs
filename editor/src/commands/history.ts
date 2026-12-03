import type {MessageDescriptor} from '../i18n';
import {useEngineValue} from '../engine/engine-context';
import type {OfficeCommand, ShortcutDef} from './command';

export function historyCommand(id: string, label: MessageDescriptor, callback: string, method: string, icon: JSX.Element, shortcut: ShortcutDef, upstream: string): OfficeCommand {
  return {
    id,
    label,
    icon,
    shortcut,
    upstream,
    edits: true,
    useCommandState: () => ({enabled: useEngineValue(callback, args => !!args[0], false)}),
    run: ({call}) => void call(method),
  };
}
