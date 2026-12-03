import React, {useSyncExternalStore} from 'react';
import {
  EditIcon,
  FindReplaceIcon,
  FitPageIcon,
  FitWidthIcon,
  FullscreenIcon,
  GridIcon,
  HashtagIcon,
  MoonIcon,
  MultiplePagesIcon,
  PilcrowIcon,
  ReviewIcon,
  RulerIcon,
  SearchIcon,
  ShowIcon,
  SpellCheckIcon,
  ThumbnailsIcon,
  TitleCaseIcon,
  TranslateIcon,
  WordCountIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from '@drime-docs/icons';
import {message} from '../../../i18n';
import {useIsDarkMode} from '../../../host';
import type {CommandContext, OfficeCommand} from '../../../commands/command';
import {useEngineValue} from '../../../engine/engine-context';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {lazyModule} from '../../../shell/deferred';
import type {SearchFocusRequest} from './search-panel';
import {currentView, isPanelOpen, setView, useIsPanelOpen, useViewFlag, ViewState} from './view-state';

export const viewDialogs = lazyModule(() => import('./view-dialogs'));

type Label = ReturnType<typeof message>;

function flag(id: string, label: Label, key: keyof ViewState, upstream: string, icon: React.ReactNode, extra?: Partial<OfficeCommand>): OfficeCommand {
  return {
    id,
    label,
    icon,
    upstream,
    useCommandState: () => ({checked: useViewFlag(key)}),
    run: ({engine}) => setView(engine, {[key]: !currentView(engine)[key]}),
    ...extra,
  };
}

function openSearch({engine, open}: CommandContext, field: SearchFocusRequest['field']) {
  engine.store.set('docs:search-focus', {field, at: Date.now()} satisfies SearchFocusRequest);
  if (!isPanelOpen(engine, 'search')) open('panel:search');
}

const useZoomType = () => useEngineValue('asc_onZoomChange', args => Number(args[1] ?? 0), 0);

function fit(id: string, label: Label, type: number, method: string, icon: React.ReactNode): OfficeCommand {
  return {
    id,
    label,
    icon,
    upstream: 'ViewTab.onBtnZoomTo',
    useCommandState: () => ({checked: useZoomType() === type}),
    run: ({engine, call}) => {
      void call(Number(engine.store.get('asc_onZoomChange')?.[1] ?? 0) === type ? 'zoomCustomMode' : method);
    },
  };
}

export const ALL_ZOOMS = [50, 75, 90, 100, 125, 150, 175, 200, 300, 400, 500];

const zoomLabel = (value: number) => message(':value%', {values: {value}});

const ZOOM_COMMANDS: OfficeCommand[] = ALL_ZOOMS.map(value => ({
  id: `view.zoom-${value}`,
  label: zoomLabel(value),
  upstream: 'ViewTab.onSelectedZoomValue',
  useCommandState: () => ({
    checked: useEngineValue('asc_onZoomChange', args => Number(args[0]) === value && !args[1], value === 100),
  }),
  run: ({call}) => void call('zoom', value),
}));

type EditingMode = 'edit' | 'review' | 'view';

interface ModeState {
  ready: boolean;
  mode: EditingMode;
  disconnected: boolean;
  capabilities: {isEdit: boolean; canReview: boolean};
  protection: {isReviewOnly: boolean};
}

function modeCommand(mode: EditingMode, label: Label, icon: React.ReactNode): OfficeCommand {
  return {
    id: `view.mode-${mode}`,
    label,
    icon,
    upstream: 'Main.onDocModeApply',
    useCommandState: () =>
      useEngineValue(
        'docs:review:state',
        args => {
          const state = args[0] as ModeState | undefined;
          if (!state?.ready) return {enabled: false, checked: mode === 'view'};
          const offered =
            mode === 'view' || (mode === 'edit' ? state.capabilities.isEdit && !state.protection.isReviewOnly : state.capabilities.canReview);
          return {enabled: offered && !state.disconnected, checked: state.mode === mode};
        },
        {enabled: false, checked: mode === 'view'},
        (a, b) => a.enabled === b.enabled && a.checked === b.checked,
      ),
    run: ({engine}) => {
      engine.focus();
      void engine.client.host('reviewApplyMode', mode);
    },
  };
}

const MODE_COMMANDS: OfficeCommand[] = [
  modeCommand('edit', message('Edit'), <EditIcon size="sm" />),
  modeCommand('review', message('Review'), <ReviewIcon size="sm" />),
  modeCommand('view', message('View'), <ShowIcon size="sm" />),
];

const onFullscreenChange = (listener: () => void) => {
  document.addEventListener('fullscreenchange', listener);
  return () => document.removeEventListener('fullscreenchange', listener);
};

const useFullscreen = () => useSyncExternalStore(onFullscreenChange, () => !!document.fullscreenElement);

export const VIEW_COMMANDS: OfficeCommand[] = [
  {
    id: 'view.find',
    label: message('Find'),
    icon: <SearchIcon size="sm" />,
    shortcut: {key: 'F', mod: true},
    upstream: 'LeftMenu.onShortcut',
    run: context => openSearch(context, 'find'),
  },
  {
    id: 'view.replace',
    label: message('Find and replace'),
    icon: <FindReplaceIcon size="sm" />,
    shortcut: {key: 'H', mod: true},
    upstream: 'LeftMenu.onShortcut',
    run: context => openSearch(context, 'replace'),
  },
  {
    id: 'view.find-close',
    label: message('Close search'),
    upstream: 'Common.Views.SearchPanel.onClickClosePanel',
    run: ({engine, open}) => {
      if (isPanelOpen(engine, 'search')) open('panel:search');
      engine.focus();
    },
  },
  {
    id: 'view.thumbnails',
    label: message('Page thumbnails'),
    icon: <ThumbnailsIcon size="sm" />,
    upstream: 'PageThumbnails',
    useCommandState: () => ({checked: useIsPanelOpen('thumbnails')}),
    run: ({engine, open}) => {
      open('panel:thumbnails');
      engine.focus();
    },
  },

  flag('view.rulers', message('Rulers'), 'rulers', 'ViewTab.onChangeRulers', <RulerIcon size="sm" />, {edits: true}),
  flag('view.para-marks', message('Non-printing characters'), 'paraMarks', 'Toolbar.onNonPrintingToggle', <PilcrowIcon size="sm" />, {
    shortcut: {key: '8', mod: true, shift: true},
  }),
  flag('view.table-gridlines', message('Table gridlines'), 'tableGridlines', 'Toolbar.onMenuNonPrintingToggle', <GridIcon size="sm" />),
  flag('view.multipage', message('Multiple pages'), 'multipage', 'ViewTab.onMultiplePages', <MultiplePagesIcon size="sm" />),
  flag('view.dark-document', message('Dark document'), 'darkDocument', 'ViewTab.onChangeDarkMode', <MoonIcon size="sm" />, {
    useCommandState: () => ({checked: useViewFlag('darkDocument'), enabled: useIsDarkMode()}),
  }),

  {
    id: 'view.zoom-in',
    label: message('Zoom in'),
    icon: <ZoomInIcon size="sm" />,
    shortcut: {key: '+', mod: true},
    upstream: 'Statusbar.zoomDocument',
    run: ({call}) => void call('zoomIn'),
  },
  {
    id: 'view.zoom-out',
    label: message('Zoom out'),
    icon: <ZoomOutIcon size="sm" />,
    shortcut: {key: '-', mod: true},
    upstream: 'Statusbar.zoomDocument',
    run: ({call}) => void call('zoomOut'),
  },
  {
    id: 'view.zoom-reset',
    label: message('Actual size'),
    shortcut: {key: '0', mod: true},
    upstream: 'ViewTab.onZoomTo100',
    run: ({call}) => void call('zoom', 100),
  },
  fit('view.fit-width', message('Fit page width'), 1, 'zoomFitToWidth', <FitWidthIcon size="sm" />),
  fit('view.fit-page', message('Fit page'), 2, 'zoomFitToPage', <FitPageIcon size="sm" />),
  ...ZOOM_COMMANDS,

  flag('view.spellcheck', message('Check spelling'), 'spellCheck', 'ReviewChanges.onTurnSpelling', <SpellCheckIcon size="sm" />, {edits: true}),
  flag('view.spell-ignore-uppercase', message('Ignore words in uppercase'), 'ignoreUppercase', 'Main.applySettings', <TitleCaseIcon size="sm" />, {edits: true}),
  flag('view.spell-ignore-numbers', message('Ignore words with numbers'), 'ignoreNumbers', 'Main.applySettings', <HashtagIcon size="sm" />, {edits: true}),
  {
    id: 'view.text-language',
    label: message('Language of the text…'),
    icon: <TranslateIcon size="sm" />,
    edits: true,
    upstream: 'Statusbar.onLangMenu',
    run: async ({engine}) => void openEngineDialog(engine, (await viewDialogs()).LanguageDialog, {scope: 'text'}),
  },
  {
    id: 'view.document-language',
    label: message('Document language…'),
    icon: <TranslateIcon size="sm" />,
    edits: true,
    upstream: 'ReviewChanges.onDocLanguage',
    run: async ({engine}) => void openEngineDialog(engine, (await viewDialogs()).LanguageDialog, {scope: 'document'}),
  },
  {
    id: 'view.word-count',
    label: message('Word count'),
    icon: <WordCountIcon size="sm" />,
    shortcut: {key: 'C', mod: true, shift: true},
    upstream: 'Statusbar.onDocInfoShow',
    run: async ({engine}) => void openEngineDialog(engine, (await viewDialogs()).WordCountDialog, {}),
  },
  {
    id: 'view.full-screen',
    label: message('Full screen'),
    icon: <FullscreenIcon size="sm" />,
    upstream: 'LeftMenu.onFullScreen',
    useCommandState: () => ({checked: useFullscreen()}),
    run: () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}),
  },
  ...MODE_COMMANDS,
];
