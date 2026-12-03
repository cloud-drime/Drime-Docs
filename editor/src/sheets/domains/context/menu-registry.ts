import type {MessageDescriptor} from '../../../i18n';
import {cmd, type MenuNode, sep} from '../../../commands/command';
import {tidy} from '../../../commands/menu-layout';
import {SHEETS_DOMAINS} from '../index';

interface Registry {
  commands: Set<string>;
  submenus: Map<string, Extract<MenuNode, {type: 'submenu'}>>;
}

let registry: Registry | null = null;

function collect(nodes: MenuNode[], into: Registry['submenus']) {
  nodes.forEach(node => {
    if (node.type !== 'submenu') return;
    if (!into.has(node.id)) into.set(node.id, node);
    collect(node.items, into);
  });
}

function known(): Registry {
  if (!registry) {
    const commands = new Set<string>(SHEETS_DOMAINS.flatMap(domain => domain.commands.map(command => command.id)));
    const submenus: Registry['submenus'] = new Map();
    SHEETS_DOMAINS.forEach(domain => Object.values(domain.menus ?? {}).forEach(nodes => collect(nodes ?? [], submenus)));
    registry = {commands, submenus};
  }
  return registry;
}

export function hasCommand(id: string) {
  return known().commands.has(id);
}

export function pick(candidates: string[], extra?: {label?: MessageDescriptor; icon?: JSX.Element}): MenuNode[] {
  const {commands, submenus} = known();
  for (const id of candidates) {
    const submenu = submenus.get(id);
    if (submenu) return [extra ? {...submenu, ...extra} : submenu];
    if (commands.has(id)) return [cmd(id, extra)];
  }
  return [];
}

export function resolveNodes(candidates: (string | '|')[]): MenuNode[] {
  return tidy(candidates.flatMap(id => (id === '|' ? [sep] : pick([id]))));
}
