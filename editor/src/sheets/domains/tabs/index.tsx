import {useContext} from 'react';
import {ArrowLeftIcon, ArrowRightIcon, CopyIcon, DeleteIcon, FillColorIcon, HideIcon, LockIcon, PaperPlusIcon, PlusIcon, RenameIcon} from '@drime-docs/icons';
import {message, Trans} from '../../../i18n';
import {ConfirmationDialog} from '../../../ui';
import {cmd, type CommandContext, type CommandState, type MenuNode, type OfficeCommand, sep} from '../../../commands/command';
import {useEditorMode} from '../../../commands/command-context';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {MenuRows} from '../../../shell/menus/menu-rows';
import type {SheetsDomain} from '../domain';
import {resolveNodes} from '../context/menu-registry';
import {RENAMING, SheetIndexContext, type SheetList, useSheetList} from './sheet-state';
import {SheetColorRows} from './sheet-colors';
import {PLACE_COMMANDS, SheetPlace} from './sheet-place';

export {SheetTabs} from './sheet-tabs';

const NEW_SHEET_PREFIX = message('Sheet');

function prefix(context: CommandContext) {
  return context.engine.host.translate?.(NEW_SHEET_PREFIX) ?? NEW_SHEET_PREFIX.message;
}

function sheets(context: CommandContext): SheetList {
  return (context.engine.store.get('cell:sheets')?.[0] as SheetList | undefined) ?? {active: 0, sheets: [], locked: false};
}

const visibleCount = (list: SheetList) => list.sheets.filter(sheet => !sheet.hidden).length;

function useTabState(extra?: (list: SheetList, index: number) => boolean): CommandState {
  const list = useSheetList();
  const scoped = useContext(SheetIndexContext);
  const editing = useEditorMode() !== 'view';
  return {enabled: editing && !list.locked && (extra ? extra(list, scoped ?? list.active) : true)};
}

function tabCommand(id: string, label: OfficeCommand['label'], run: OfficeCommand['run'], extra: Partial<OfficeCommand> = {}): OfficeCommand {
  return {id, label, edits: true, useCommandState: () => useTabState(), run, ...extra};
}

const indexOf = (context: CommandContext, value: unknown) => (typeof value === 'number' ? value : sheets(context).active);

const COMMANDS: OfficeCommand[] = [
  tabCommand('tabs.add-sheet', message('Create sheet'), context => context.engine.client.host('cellAddSheet', prefix(context)), {
    icon: <PlusIcon size="sm" />,
    shortcut: {key: 'F11', shift: true},
    upstream: 'Statusbar.onAddWorksheetClick',
  }),
  {
    id: 'tabs.show-sheet',
    label: message('Go to sheet'),
    upstream: 'Statusbar.onSheetChanged',
    run: ({engine}, index: number) => engine.client.host('cellShowSheet', index),
  },
  tabCommand('tabs.insert-right', message('Create sheet to the right'), (context, value) => context.engine.client.host('cellSheetInsertAfter', indexOf(context, value), prefix(context)), {
    icon: <PaperPlusIcon size="sm" />,
    shortcut: {key: 'F11', shift: true},
    upstream: 'Statusbar.onAddWorksheetClick',
  }),
  tabCommand(
    'tabs.delete',
    message('Delete'),
    async (context, value) => {
      const index = indexOf(context, value);
      const name = sheets(context).sheets.find(sheet => sheet.index === index)?.name ?? '';
      const confirmed = await openEngineDialog(context.engine, ConfirmationDialog, {
        title: <Trans message="Delete sheet" />,
        body: <Trans message="Delete “:name”? The sheet may contain data." values={{name}} />,
        confirm: <Trans message="Delete" />,
      });
      if (confirmed) await context.engine.client.host('cellSheetDelete', index);
    },
    {icon: <DeleteIcon size="sm" />, upstream: 'Statusbar.deleteWorksheet', useCommandState: () => useTabState(list => visibleCount(list) > 1)},
  ),
  tabCommand('tabs.copy', message('Create copy'), (context, value) => context.engine.client.host('cellSheetCopy', indexOf(context, value)), {
    icon: <CopyIcon size="sm" />,
    upstream: 'Statusbar.moveWorksheet',
  }),
  tabCommand('tabs.rename', message('Rename'), (context, value) => context.engine.store.set(RENAMING, indexOf(context, value)), {
    icon: <RenameIcon size="sm" />,
    upstream: 'Statusbar.renameWorksheet',
  }),
  tabCommand('tabs.color', message('Change color'), (context, value: {index: number; color: string | null}) => context.engine.client.host('cellSheetColor', value.index, value.color), {
    icon: <FillColorIcon size="sm" />,
    upstream: 'Statusbar.setWorksheetColor',
  }),
  tabCommand('tabs.hide', message('Hide sheet'), (context, value) => context.engine.client.host('cellSheetHide', indexOf(context, value)), {
    icon: <HideIcon size="sm" />,
    upstream: 'Statusbar.hideWorksheet',
    useCommandState: () => useTabState(list => visibleCount(list) > 1),
  }),
  tabCommand('tabs.unhide', message('Show sheet'), (context, value) => context.engine.client.host('cellSheetUnhide', indexOf(context, value)), {
    upstream: 'Statusbar.hideWorksheet',
  }),
  tabCommand(
    'tabs.move-right',
    message('Move right'),
    (context, value) => {
      const index = indexOf(context, value);
      return context.engine.client.host('cellSheetMove', index, index + 1);
    },
    {icon: <ArrowRightIcon size="sm" />, upstream: 'Statusbar.moveWorksheet', useCommandState: () => useTabState((list, index) => index < list.sheets.length - 1)},
  ),
  tabCommand(
    'tabs.move-left',
    message('Move left'),
    (context, value) => {
      const index = indexOf(context, value);
      return context.engine.client.host('cellSheetMove', index, index - 1);
    },
    {icon: <ArrowLeftIcon size="sm" />, upstream: 'Statusbar.moveWorksheet', useCommandState: () => useTabState((_, index) => index > 0)},
  ),
  tabCommand('tabs.move', message('Move sheet'), (context, value: {from: number; to: number}) => context.engine.client.host('cellSheetMove', value.from, value.to), {
    upstream: 'Statusbar.moveWorksheet',
  }),
];

const PROTECT_CANDIDATES = ['data.protect-sheet'];

function ProtectRow({close}: {close: () => void}) {
  const nodes = resolveNodes(PROTECT_CANDIDATES)
    .slice(0, 1)
    .map(node => (node.type === 'command' ? {...node, label: message('Sheet protection settings'), icon: <LockIcon size="sm" />} : node));
  return nodes.length ? <MenuRows nodes={nodes} close={close} /> : null;
}

const TAB_MENU: MenuNode[] = [
  cmd('tabs.delete'),
  cmd('tabs.copy'),
  cmd('tabs.insert-right'),
  cmd('tabs.rename'),
  {
    type: 'submenu',
    id: 'tabs.color-menu',
    label: message('Change color'),
    icon: <FillColorIcon size="sm" />,
    edits: true,
    useEnabled: () => useTabState().enabled !== false,
    items: [{type: 'custom', id: 'tabs.color-picker', render: close => <SheetColorRows close={close} />}],
  },
  cmd('tabs.hide'),
  sep,
  {type: 'custom', id: 'tabs.protect', render: close => <ProtectRow close={close} />},
  cmd('tabs.move-right'),
  cmd('tabs.move-left'),
];

export const tabsDomain: SheetsDomain = {
  commands: [...COMMANDS, ...PLACE_COMMANDS],
  subscriptions: [],
  runtime: SheetPlace,
  menus: {insert: [cmd('tabs.add-sheet', {label: message('Sheet'), icon: <PaperPlusIcon size="sm" />})], tab: TAB_MENU},
};
