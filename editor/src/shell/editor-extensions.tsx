import {type ComponentType, createContext, type ReactNode, useContext, useMemo} from 'react';
import {sep, type MenuNode, type OfficeCommand} from '../commands/command';
import {tidy} from '../commands/menu-layout';
import type {MessageDescriptor} from '../i18n';
import {type DocsFile, type EditorContribution, type EngineDocumentType, useDocsHost} from '../host';
import type {OfficeMenu} from './menus/office-menubar';

interface ExtensionScope {
  app: EngineDocumentType;
  file: DocsFile | null;
  contributions: EditorContribution[];
}

const NONE: EditorContribution[] = [];
const NO_NODES: MenuNode[] = [];
const ExtensionContext = createContext<ExtensionScope>({app: 'word', file: null, contributions: NONE});

export function useContributions(app: EngineDocumentType): EditorContribution[] {
  const extensions = useDocsHost().extensions;
  return useMemo(() => extensions?.flatMap(extension => extension[app] ?? []) ?? NONE, [extensions, app]);
}

export function ExtensionScopeProvider({app, file, contributions, children}: ExtensionScope & {children: ReactNode}) {
  const scope = useMemo(() => ({app, file, contributions}), [app, file, contributions]);
  return <ExtensionContext.Provider value={scope}>{children}</ExtensionContext.Provider>;
}

export function withExtensionCommands(commands: OfficeCommand[], contributions: EditorContribution[]): OfficeCommand[] {
  const added = contributions.flatMap(contribution => contribution.commands ?? []);
  return added.length ? [...commands, ...added] : commands;
}

export function withExtensionPanels(panels: Record<string, ComponentType>, contributions: EditorContribution[]): Record<string, ComponentType> {
  const added = contributions.filter(contribution => contribution.panels);
  return added.length ? Object.assign({}, panels, ...added.map(contribution => contribution.panels)) : panels;
}

export function ExtensionHeaderActions() {
  const {contributions} = useContext(ExtensionContext);
  return (
    <>
      {contributions.map(({HeaderAction}, index) => HeaderAction && <HeaderAction key={index} />)}
    </>
  );
}

export function ExtensionRuntimes() {
  const {app, file, contributions} = useContext(ExtensionContext);
  return (
    <>
      {contributions.map(({Runtime}, index) => Runtime && <Runtime key={index} app={app} file={file} />)}
    </>
  );
}

export function ExtensionSelectionActions() {
  const {contributions} = useContext(ExtensionContext);
  return (
    <>
      {contributions.map(({SelectionAction}, index) => SelectionAction && <SelectionAction key={index} />)}
    </>
  );
}

export function useExtensionContextNodes(): MenuNode[] {
  const {contributions} = useContext(ExtensionContext);
  const nodes = contributions.flatMap(contribution => contribution.useContextNodes?.() ?? []);
  return nodes.length ? nodes : NO_NODES;
}

export function withExtensionNodes(nodes: MenuNode[], extension: MenuNode[]): MenuNode[] {
  if (!extension.length) return nodes;
  const cut = nodes.findIndex(node => node.type !== 'separator' && /(\.cut|Cut)$/.test(node.id));
  const end = cut < 0 ? -1 : nodes.findIndex((node, index) => index > cut && node.type === 'separator');
  const at = end < 0 ? nodes.length : end + 1;
  return tidy([...nodes.slice(0, at), sep, ...extension, ...nodes.slice(at)]);
}

export function useExtensionCommandLabel(): (id: string) => MessageDescriptor | undefined {
  const {contributions} = useContext(ExtensionContext);
  return useMemo(() => {
    const labels = new Map(contributions.flatMap(contribution => contribution.commands ?? []).map(command => [command.id, command.label] as const));
    return (id: string) => labels.get(id);
  }, [contributions]);
}

export function useExtensionsBusy(): boolean {
  const {contributions} = useContext(ExtensionContext);
  return contributions.map(contribution => contribution.useBusy?.() ?? false).some(Boolean);
}

export function useExtensionMenus(menus: OfficeMenu[]): OfficeMenu[] {
  const {contributions} = useContext(ExtensionContext);
  return useMemo(() => {
    const entries = contributions.flatMap(contribution => contribution.menus ?? []);
    if (!entries.length) return menus;
    return menus.map(menu => {
      const here = entries.filter(entry => entry.menu === menu.id);
      if (!here.length) return menu;
      const start = here.filter(entry => entry.at === 'start').map(entry => entry.node);
      const end = here.filter(entry => entry.at === 'end').map(entry => entry.node);
      return {...menu, items: [...start, ...menu.items, ...end]};
    });
  }, [menus, contributions]);
}
