import {message, Trans} from '../../../i18n';
import {MENU_ROW_RADIUS} from '../../../ui';
import {type ThemeMode, useDocsHost} from '../../../host';
import {CheckIcon, EditModeIcon, SpellCheckIcon, ThemeIcon, TranslateIcon, ZoomIcon} from '@drime-docs/icons';
import {cmd, MenuNode, sep} from '../../../commands/command';
import {lazyComponent} from '../../../shell/deferred';
import type {DocsDomain} from '../domain';
import {ALL_ZOOMS, VIEW_COMMANDS, viewDialogs} from './view-commands';

export {DocsViewRuntime} from './view-runtime';
export {LiveWordCount} from './live-count';

const SearchPanel = lazyComponent(() => import('./search-panel').then(module => module.SearchPanel));
const ThumbnailsPanel = lazyComponent(() => import('./thumbnails-panel').then(module => module.ThumbnailsPanel));

const THEME_MODES: {mode: ThemeMode; label: ReturnType<typeof message>}[] = [
  {mode: 'light', label: message('Light')},
  {mode: 'dark', label: message('Dark')},
  {mode: 'system', label: message('Follow system')},
];

function ThemeRow({mode, label, close}: {mode: ThemeMode; label: ReturnType<typeof message>; close: () => void}) {
  const {themeMode, setThemeMode} = useDocsHost();
  if (!setThemeMode) return null;
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={themeMode === mode}
      className={`flex h-40 w-full items-center gap-12 whitespace-nowrap pl-10 pr-14 text-left text-sm text-main outline-none hover:bg-hover focus-visible:bg-hover ${MENU_ROW_RADIUS}`}
      onClick={() => {
        close();
        setThemeMode(mode);
      }}
    >
      <span className="w-20 flex-shrink-0" />
      <span className="min-w-0 flex-auto">
        <Trans {...label} />
      </span>
      {themeMode === mode && <CheckIcon size="sm" className="flex-shrink-0" />}
    </button>
  );
}

const viewMenu: MenuNode[] = [
  {
    type: 'submenu',
    id: 'view.mode',
    label: message('Mode'),
    icon: <EditModeIcon size="sm" />,
    items: [cmd('view.mode-edit'), cmd('view.mode-review'), cmd('view.mode-view')],
  },
  sep,
  cmd('navigation.toggle'),
  cmd('view.thumbnails'),
  sep,
  cmd('view.rulers'),
  cmd('view.para-marks'),
  cmd('view.table-gridlines'),
  sep,
  {
    type: 'submenu',
    id: 'view.zoom',
    label: message('Zoom'),
    icon: <ZoomIcon size="sm" />,
    items: [
      cmd('view.fit-width'),
      cmd('view.fit-page'),
      cmd('view.multipage'),
      sep,
      cmd('view.zoom-in'),
      cmd('view.zoom-out'),
      cmd('view.zoom-reset'),
      sep,
      ...ALL_ZOOMS.map(value => cmd(`view.zoom-${value}`)),
    ],
  },
  {
    type: 'submenu',
    id: 'view.interface-theme',
    label: message('Interface theme'),
    icon: <ThemeIcon size="sm" />,
    items: [
      ...THEME_MODES.map(({mode, label}) => ({
        type: 'custom' as const,
        id: `view.theme-${mode}`,
        render: (close: () => void) => <ThemeRow mode={mode} label={label} close={close} />,
      })),
      sep,
      cmd('view.dark-document'),
    ],
  },
];

const toolsMenu: MenuNode[] = [
  {
    type: 'submenu',
    id: 'view.spelling',
    label: message('Spelling'),
    icon: <SpellCheckIcon size="sm" />,
    items: [cmd('view.spellcheck'), sep, cmd('view.spell-ignore-uppercase'), cmd('view.spell-ignore-numbers')],
  },
  {
    type: 'submenu',
    id: 'view.language',
    label: message('Language'),
    icon: <TranslateIcon size="sm" />,
    items: [cmd('view.text-language'), cmd('view.document-language')],
  },
  cmd('view.word-count'),
];

export const viewDomain: DocsDomain = {
  commands: VIEW_COMMANDS,
  subscriptions: [
    {name: 'asc_onSetSearchCurrent', coalesce: true},
    {name: 'asc_onStartTextAroundSearch'},
    {name: 'asc_onGetTextAroundSearchPack'},
    {name: 'asc_onRemoveTextAroundSearch'},
    {name: 'asc_onSearchEnd'},
    {name: 'asc_onReplaceAll'},
    {name: 'asc_onTextLanguage', coalesce: true},
  ],
  panels: {search: SearchPanel, thumbnails: ThumbnailsPanel},
  menus: {
    edit: [sep, cmd('view.find'), cmd('view.replace')],
    view: viewMenu,
    tools: toolsMenu,
  },
  preload() {
    viewDialogs.preload();
    SearchPanel.preload();
    ThumbnailsPanel.preload();
  },
};
