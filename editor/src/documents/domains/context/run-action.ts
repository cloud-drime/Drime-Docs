import {useCallback} from 'react';
import {useCommandRunner} from '../../../commands/command-context';
import {useEngine} from '../../../engine/engine-context';
import type {MenuNode, OfficeCommand} from '../../../commands/command';
import {TEXT_COMMANDS} from '../../commands/text-commands';
import {DOCS_DOMAINS} from '../index';
import type {RowAction} from './context-menu-model';

let ids: Set<string> | null = null;
let submenus: Map<string, MenuNode> | null = null;

function collectSubmenus(nodes: MenuNode[], into: Map<string, MenuNode>) {
  nodes.forEach(node => {
    if (node.type !== 'submenu') return;
    into.set(node.id, node);
    collectSubmenus(node.items, into);
  });
}

export function findSubmenu(id: string): MenuNode | undefined {
  if (!submenus) {
    const found = new Map<string, MenuNode>();
    DOCS_DOMAINS.forEach(domain => Object.values(domain.menus ?? {}).forEach(nodes => collectSubmenus(nodes ?? [], found)));
    submenus = found;
  }
  return submenus.get(id);
}

function knownCommandIds(): Set<string> {
  if (!ids) {
    const commands: OfficeCommand[] = [...TEXT_COMMANDS, ...DOCS_DOMAINS.flatMap(domain => domain.commands)];
    ids = new Set(commands.map(command => command.id));
  }
  return ids;
}

export function isKnownCommand(id: string) {
  return knownCommandIds().has(id);
}

export function isActionable(action: RowAction) {
  return !!(action.action || action.equation || (action.command && isKnownCommand(action.command)));
}

export function useRunAction() {
  const engine = useEngine();
  const run = useCommandRunner();
  return useCallback(
    (action: RowAction) => {
      if (action.command && isKnownCommand(action.command)) {
        run(action.command, action.value);
      } else if (action.action) {
        void engine.client.host('contextAction', action.action, action.payload).catch(error => console.error(error));
      } else if (action.equation) {
        void engine.client.host('contextEquationMenu', action.equation).catch(error => console.error(error));
      }
      engine.focus();
    },
    [engine, run],
  );
}
