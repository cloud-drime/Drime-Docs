import type {ReactNode} from 'react';
import type {MessageDescriptor} from '../i18n';
import type {EngineHandle} from '../engine/engine-context';

export interface ShortcutDef {
  key: string;
  mod?: boolean;
  shift?: boolean;
  alt?: boolean;
}

export interface CommandState {
  enabled?: boolean;
  checked?: boolean | 'mixed';
  label?: MessageDescriptor;
  icon?: ReactNode;
}

export interface CommandContext {
  engine: EngineHandle;
  call: <T = unknown>(method: string, ...args: unknown[]) => Promise<T>;
  open: (surface: string) => void;
}

export interface OfficeCommand {
  id: string;
  label: MessageDescriptor;
  icon?: ReactNode;
  shortcut?: ShortcutDef;
  upstream?: string;
  edits?: boolean;
  useCommandState?: () => CommandState;
  run(context: CommandContext, value?: unknown): unknown;
}

export type MenuNode =
  | {type: 'command'; id: string; value?: unknown; label?: MessageDescriptor; icon?: ReactNode}
  | {type: 'separator'}
  | {
      type: 'submenu';
      id: string;
      label: MessageDescriptor;
      icon?: ReactNode;
      items: MenuNode[];
      edits?: boolean;
      useEnabled?: () => boolean;
    }
  | {type: 'custom'; id: string; render: (close: () => void) => ReactNode};

export const cmd = (id: string, extra?: Partial<Omit<Extract<MenuNode, {type: 'command'}>, 'type' | 'id'>>): MenuNode => ({
  type: 'command',
  id,
  ...extra,
});
export const sep: MenuNode = {type: 'separator'};
