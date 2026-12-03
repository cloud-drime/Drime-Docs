import {FitWidthIcon, OutlineIcon, PaperIcon, PaperPlusIcon} from '@drime-docs/icons';
import {interpolate, message, type MessageDescriptor, type Translate, useTrans} from '../../../i18n';
import {cmd, type MenuNode, type OfficeCommand} from '../../../commands/command';
import {lazyComponent} from '../../../shell/deferred';
import type {DocsDomain} from '../domain';
import {useIsPanelOpen} from '../view/view-state';
import {TEXT_WIDTHS, usePageless, useDocTabs} from './doc-tabs-state';

const DocTabsPanel = lazyComponent(() => import('./doc-tabs-panel').then(module => module.DocTabsPanel));

let translate: Translate | null = null;
const text = (descriptor: MessageDescriptor) => (translate ? translate(descriptor) : interpolate(descriptor.message, descriptor.values));

const DOC_TABS_COMMANDS: OfficeCommand[] = [
  {
    id: 'doc-tabs.panel',
    label: message('Show tabs & outlines'),
    icon: <OutlineIcon size="sm" />,
    useCommandState: () => ({checked: useIsPanelOpen('navigation')}),
    run: ({engine, open}) => {
      open('panel:navigation');
      engine.focus();
    },
  },
  {
    id: 'doc-tabs.insert',
    label: message('Tab'),
    icon: <PaperPlusIcon size="sm" />,
    edits: true,
    useCommandState: () => {
      translate = useTrans().trans;
      return {enabled: useDocTabs().available};
    },
    run: async ({engine, open}) => {
      const tabs = (engine.store.get('docs:tabs')?.[0] as {tabs?: unknown[]} | undefined)?.tabs ?? [];
      const count = Math.max(1, tabs.length);
      await engine.client.host('docTabsAdd', {
        title: text(message('Tab :number', {values: {number: count + 1}})),
        firstTitle: text(message('Tab :number', {values: {number: 1}})),
      });
      open('panel:navigation');
      engine.focus();
    },
  },
  {
    id: 'pageless.toggle',
    label: message('Switch to pageless format'),
    icon: <PaperIcon size="sm" />,
    edits: true,
    useCommandState: () => {
      const state = usePageless();
      return {enabled: state.available, label: state.pageless ? message('Switch to pages format') : message('Switch to pageless format')};
    },
    run: async ({engine}) => {
      const current = engine.store.get('docs:pageless')?.[0] as {pageless?: boolean} | undefined;
      await engine.client.host('pagelessSet', !current?.pageless);
      engine.focus();
    },
  },
  ...TEXT_WIDTHS.map(
    ({width, label}): OfficeCommand => ({
      id: `pageless.width-${width}`,
      label,
      useCommandState: () => {
        const state = usePageless();
        return {enabled: state.pageless, checked: state.pageless && state.width === width};
      },
      run: async ({engine}) => {
        await engine.client.host('pagelessWidth', width);
        engine.focus();
      },
    }),
  ),
];

const VIEW_MENU: MenuNode[] = [
  {
    type: 'submenu',
    id: 'pageless.text-width',
    label: message('Text width'),
    icon: <FitWidthIcon size="sm" />,
    items: TEXT_WIDTHS.map(({width}) => cmd(`pageless.width-${width}`)),
    useEnabled: () => usePageless().pageless,
  },
];

export const docTabsDomain: DocsDomain = {
  commands: DOC_TABS_COMMANDS,
  subscriptions: [],
  panels: {navigation: DocTabsPanel},
  menus: {view: VIEW_MENU},
  preload: DocTabsPanel.preload,
};
