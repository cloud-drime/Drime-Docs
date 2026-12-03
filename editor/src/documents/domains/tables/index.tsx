import {
  BorderAllIcon,
  BorderStyleIcon,
  DeleteIcon,
  FillColorIcon,
  OpacityIcon,
  PlusIcon,
  SelectCellIcon,
  SelectColumnIcon,
  SelectRowIcon,
  TableGridIcon,
  TableIcon,
  TextHorizontalIcon,
  TickSquareIcon,
  TuneIcon,
  VerticalAlignMiddleIcon,
} from '@drime-docs/icons';
import {message} from '../../../i18n';
import {cmd, MenuNode, sep} from '../../../commands/command';
import {lazyComponent} from '../../../shell/deferred';
import {LazyTableGridPicker} from '../../../shell/lazy-table-grid-picker';
import type {DocsDomain} from '../domain';
import {BORDER_POSITIONS} from './border-positions';
import {preloadTableDialogs, TABLE_COMMANDS} from './table-commands';
import {BorderColorMenuPanel, ShadingMenuPanel} from './table-menu-panels';
import {useCanFormatTable, useCanInsertTable} from './table-state';
import {BORDER_SIZES_PT} from './table-wire';

export {TableTools} from './table-toolbar';

const TableSettingsPanel = lazyComponent(() => import('./table-settings-panel').then(module => module.TableSettingsPanel));

const NO_ICON = <></>;

const INSERT_TABLE_MENU: MenuNode = {
  type: 'submenu',
  id: 'tables.menu-insert-table',
  label: message('Table'),
  icon: <TableIcon size="sm" />,
  edits: true,
  useEnabled: useCanInsertTable,
  items: [
    {type: 'custom', id: 'tables.grid-picker', render: close => <LazyTableGridPicker close={close} command="tables.insert" />},
    sep,
    cmd('tables.insert-custom'),
    cmd('tables.draw'),
    cmd('tables.erase'),
    cmd('tables.text-to-table'),
  ],
};

const TABLE_FORMATTING_MENU: MenuNode = {
  type: 'submenu',
  id: 'tables.menu-format',
  label: message('Table formatting'),
  icon: <TableIcon size="sm" />,
  edits: true,
  useEnabled: useCanFormatTable,
  items: [
    {
      type: 'submenu',
      id: 'tables.menu-select',
      label: message('Select'),
      icon: <TickSquareIcon size="sm" />,
      items: [
        cmd('tables.select-row', {label: message('Row'), icon: <SelectRowIcon size="sm" />}),
        cmd('tables.select-column', {label: message('Column'), icon: <SelectColumnIcon size="sm" />}),
        cmd('tables.select-cell', {label: message('Cell'), icon: <SelectCellIcon size="sm" />}),
        cmd('tables.select-table', {label: message('Table'), icon: <TableGridIcon size="sm" />}),
      ],
    },
    {
      type: 'submenu',
      id: 'tables.menu-insert',
      label: message('Insert'),
      icon: <PlusIcon size="sm" />,
      items: [
        cmd('tables.insert-row-above', {label: message('Row above')}),
        cmd('tables.insert-row-below', {label: message('Row below')}),
        cmd('tables.insert-column-left', {label: message('Column left')}),
        cmd('tables.insert-column-right', {label: message('Column right')}),
        sep,
        cmd('tables.insert-several'),
      ],
    },
    {
      type: 'submenu',
      id: 'tables.menu-delete',
      label: message('Delete'),
      icon: <DeleteIcon size="sm" />,
      items: [
        cmd('tables.delete-row', {label: message('Row')}),
        cmd('tables.delete-column', {label: message('Column')}),
        cmd('tables.delete-cells'),
        cmd('tables.delete-table', {label: message('Table')}),
      ],
    },
    sep,
    cmd('tables.merge'),
    cmd('tables.unmerge'),
    cmd('tables.split'),
    cmd('tables.distribute-rows'),
    cmd('tables.distribute-columns'),
    sep,
    cmd('tables.sort-ascending'),
    cmd('tables.sort-descending'),
    cmd('tables.pin-header-rows'),
    cmd('tables.unpin-header-rows', {icon: NO_ICON}),
    sep,
    {
      type: 'submenu',
      id: 'tables.menu-valign',
      label: message('Text alignment'),
      icon: <VerticalAlignMiddleIcon size="sm" />,
      items: [cmd('tables.valign-top'), cmd('tables.valign-center'), cmd('tables.valign-bottom')],
    },
    {
      type: 'submenu',
      id: 'tables.menu-direction',
      label: message('Text direction'),
      icon: <TextHorizontalIcon size="sm" />,
      items: [cmd('tables.direction-horizontal'), cmd('tables.direction-down'), cmd('tables.direction-up')],
    },
    {
      type: 'submenu',
      id: 'tables.menu-borders',
      label: message('Borders'),
      icon: <BorderAllIcon size="sm" />,
      items: [
        ...BORDER_POSITIONS.map(position => cmd(`tables.border-${position.id}`)),
        sep,
        {
          type: 'submenu',
          id: 'tables.menu-border-width',
          label: message('Border size'),
          icon: <BorderStyleIcon size="sm" />,
          items: BORDER_SIZES_PT.map(pt => cmd(`tables.border-width-${String(pt).replace('.', '_')}`, {icon: NO_ICON})),
        },
        {
          type: 'submenu',
          id: 'tables.menu-border-color',
          label: message('Border color'),
          icon: <OpacityIcon size="sm" />,
          items: [{type: 'custom', id: 'tables.border-color-panel', render: close => <BorderColorMenuPanel close={close} />}],
        },
      ],
    },
    {
      type: 'submenu',
      id: 'tables.menu-shading',
      label: message('Shading'),
      icon: <FillColorIcon size="sm" />,
      items: [{type: 'custom', id: 'tables.shading-panel', render: close => <ShadingMenuPanel close={close} />}],
    },
    sep,
    {
      type: 'submenu',
      id: 'tables.menu-options',
      label: message('Table options'),
      icon: <TuneIcon size="sm" />,
      items: [
        cmd('tables.look-header', {icon: NO_ICON}),
        cmd('tables.look-total', {icon: NO_ICON}),
        cmd('tables.look-banded-rows', {icon: NO_ICON}),
        cmd('tables.look-first-column', {icon: NO_ICON}),
        cmd('tables.look-last-column', {icon: NO_ICON}),
        cmd('tables.look-banded-columns', {icon: NO_ICON}),
        sep,
        cmd('tables.repeat-header', {icon: NO_ICON}),
        cmd('tables.allow-row-break', {icon: NO_ICON}),
        cmd('tables.autofit', {icon: NO_ICON}),
      ],
    },
    cmd('tables.formula'),
    cmd('tables.table-to-text'),
    sep,
    cmd('tables.panel'),
    cmd('tables.properties'),
  ],
};

export const tablesDomain: DocsDomain = {
  commands: TABLE_COMMANDS,
  subscriptions: [
    {name: 'asc_onTableDrawModeChanged', coalesce: true},
    {name: 'asc_onTableEraseModeChanged', coalesce: true},
  ],
  panels: {table: TableSettingsPanel},
  menus: {
    insert: [INSERT_TABLE_MENU, sep],
    format: [TABLE_FORMATTING_MENU, sep],
  },
  preload() {
    preloadTableDialogs();
    LazyTableGridPicker.preload();
    TableSettingsPanel.preload();
  },
};
