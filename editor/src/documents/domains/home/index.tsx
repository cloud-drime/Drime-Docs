import type {DocsDomain} from '../domain';
import {HOME_COMMANDS, preloadHomeDialogs} from './home-commands';
import {HOME_EDIT_MENU, HOME_FORMAT_MENU, HOME_INSERT_MENU} from './home-menus';
import {ListPresets} from './list-controls';
import {StyleList} from './style-controls';

export const homeDomain: DocsDomain = {
  commands: HOME_COMMANDS,
  subscriptions: [
    {name: 'asc_updateListPatterns', coalesce: true},
    {name: 'asc_onPaintFormatChanged', coalesce: true},
    {name: 'asc_onMarkerFormatChanged', coalesce: true},
    {name: 'asc_onTextLanguage', coalesce: true},
    {name: 'asc_onTextDirection', coalesce: true},
  ],
  menus: {
    edit: HOME_EDIT_MENU,
    insert: HOME_INSERT_MENU,
    format: HOME_FORMAT_MENU,
  },
  preload() {
    preloadHomeDialogs();
    StyleList.preload();
    ListPresets.preload();
  },
};
