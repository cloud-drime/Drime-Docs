import type {DocsDomain} from '../domain';
import {lazyComponent} from '../../../shell/deferred';
import {LAYOUT_COMMANDS, preloadLayoutDialogs} from './commands';
import {FORMAT_MENU, INSERT_MENU} from './menus';

const HeaderFooterPanel = lazyComponent(() => import('./panels/header-footer-panel').then(module => module.HeaderFooterPanel));

export const layoutDomain: DocsDomain = {
  commands: LAYOUT_COMMANDS,
  subscriptions: [],
  panels: {headerfooter: HeaderFooterPanel},
  menus: {
    insert: INSERT_MENU,
    format: FORMAT_MENU,
  },
  preload() {
    preloadLayoutDialogs();
    HeaderFooterPanel.preload();
  },
};
