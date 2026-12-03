import {CommentsIcon, EditIcon, FreezeIcon, FullscreenIcon, FunctionIcon, GridLinesIcon, GroupIcon, HeadingsIcon, HideIcon, ShowIcon, ZeroIcon, ZoomIcon, ZoomInIcon, ZoomOutIcon} from '@drime-docs/icons';
import {message, type MessageDescriptor} from '../../../i18n';
import {cmd, type CommandContext, type CommandState, type MenuNode, type OfficeCommand, sep} from '../../../commands/command';
import {useEditorMode} from '../../../commands/command-context';
import {useEngineValue} from '../../../engine/engine-context';
import {MenuRows} from '../../../shell/menus/menu-rows';
import {ZOOM_PRESETS} from '../../../shell/toolbar/zoom-menu';
import type {SheetsDomain} from '../domain';
import {resolveNodes} from '../context/menu-registry';
import {ZoomControl} from './zoom-control';
import {FreezeRows, HiddenSheetRows, ModeRows, useHasHiddenSheets, ZoomRows} from './view-menus';
import {FORMULA_BAR_HIDDEN, type ViewState, useFullscreen, useViewState} from './view-state';

export {SheetsModeSelector} from './mode-selector';

function currentPercent(context: CommandContext) {
  return Math.round(Number(context.engine.store.get('asc_onZoomChanged')?.[0] ?? 1) * 100);
}

function step(context: CommandContext, direction: 1 | -1) {
  const percent = currentPercent(context);
  const next = direction > 0 ? ZOOM_PRESETS.find(value => value > percent) : [...ZOOM_PRESETS].reverse().find(value => value < percent);
  if (next) void context.call('asc_setZoom', next / 100);
}

const useEditing = () => useEditorMode() !== 'view';

function viewToggle(id: string, label: MessageDescriptor, key: 'gridlines' | 'headings' | 'zeros', upstream: string, extra: Partial<OfficeCommand> = {}): OfficeCommand {
  return {
    id,
    label,
    upstream,
    useCommandState: (): CommandState => ({checked: useViewState(state => state[key] as ViewState[typeof key]), enabled: useEditing()}),
    run: ({engine}) => {
      const current = (engine.store.get('cell:view')?.[0] as ViewState | undefined)?.[key];
      return engine.client.host('viewSet', key, !(current ?? true));
    },
    ...extra,
  };
}

const COMMANDS: OfficeCommand[] = [
  {
    id: 'view.zoom-in',
    label: message('Zoom in'),
    icon: <ZoomInIcon size="sm" />,
    shortcut: {key: '+', mod: true},
    upstream: 'Statusbar.onBtnZoomUp',
    run: context => step(context, 1),
  },
  {
    id: 'view.zoom-out',
    label: message('Zoom out'),
    icon: <ZoomOutIcon size="sm" />,
    shortcut: {key: '-', mod: true},
    upstream: 'Statusbar.onBtnZoomDown',
    run: context => step(context, -1),
  },
  {
    id: 'view.formula-bar',
    label: message('Formula bar'),
    icon: <FunctionIcon size="sm" />,
    upstream: 'ViewTab.onFormulaBar',
    useCommandState: () => ({checked: !useEngineValue(FORMULA_BAR_HIDDEN, args => !!args[0], false)}),
    run: ({engine}) => {
      const hidden = !engine.store.get(FORMULA_BAR_HIDDEN)?.[0];
      engine.store.set(FORMULA_BAR_HIDDEN, hidden);
      return engine.client.host('viewFormulaBar', !hidden);
    },
  },
  viewToggle('view.gridlines', message('Gridlines'), 'gridlines', 'ViewTab.onGridlines', {icon: <GridLinesIcon size="sm" />}),
  viewToggle('view.headings', message('Headings'), 'headings', 'ViewTab.onHeadings', {icon: <HeadingsIcon size="sm" />}),
  viewToggle('view.zeros', message('Zero values'), 'zeros', 'ViewTab.onZeros', {icon: <ZeroIcon size="sm" />}),
  {
    id: 'view.freeze-at',
    label: message('Freeze'),
    icon: <FreezeIcon size="sm" />,
    upstream: 'ViewTab.onFreeze',
    useCommandState: () => ({enabled: useEditing()}),
    run: ({engine}, value: {row: number; col: number}) => engine.client.host('viewFreeze', value),
  },
  {
    id: 'view.full-screen',
    label: message('Full screen'),
    icon: <FullscreenIcon size="sm" />,
    upstream: 'LeftMenu.onFullScreen',
    useCommandState: () => ({checked: useFullscreen()}),
    run: () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}),
  },
];

const COMMENT_CANDIDATES = ['review.comments-panel', 'review.show-comments', 'review.resolved-comments'];

const GROUP_CANDIDATES = [
  'data.group-rows',
  'data.group-columns',
  '|',
  'data.ungroup-rows',
  'data.ungroup-columns',
  'data.clear-outline',
  '|',
  'data.show-detail',
  'data.hide-detail',
  '|',
  'data.summary-below',
  'data.summary-right',
];

const useCommentRows = () => resolveNodes(COMMENT_CANDIDATES);

const VIEW_MENU: MenuNode[] = [
  {type: 'submenu', id: 'view.mode', label: message('Mode'), icon: <EditIcon size="sm" />, items: [{type: 'custom', id: 'view.mode-rows', render: close => <ModeRows close={close} />}]},
  {
    type: 'submenu',
    id: 'view.show',
    label: message('Show'),
    icon: <ShowIcon size="sm" />,
    items: [cmd('view.formula-bar'), cmd('view.gridlines'), cmd('view.headings'), cmd('formula.show-formulas'), cmd('view.zeros')],
  },
  {
    type: 'submenu',
    id: 'view.freeze',
    label: message('Freeze'),
    icon: <FreezeIcon size="sm" />,
    useEnabled: useEditing,
    items: [{type: 'custom', id: 'view.freeze-rows', render: close => <FreezeRows close={close} />}],
  },
  {
    type: 'submenu',
    id: 'view.group',
    label: message('Group'),
    icon: <GroupIcon size="sm" />,
    edits: true,
    useEnabled: () => useEditing() && resolveNodes(GROUP_CANDIDATES).length > 0,
    items: [{type: 'custom', id: 'view.group-rows', render: close => <MenuRows nodes={resolveNodes(GROUP_CANDIDATES)} close={close} />}],
  },
  {
    type: 'submenu',
    id: 'view.comments',
    label: message('Comments'),
    icon: <CommentsIcon size="sm" />,
    useEnabled: () => useCommentRows().length > 0,
    items: [{type: 'custom', id: 'view.comment-rows', render: close => <MenuRows nodes={resolveNodes(COMMENT_CANDIDATES)} close={close} />}],
  },
  {
    type: 'submenu',
    id: 'view.hidden-sheets',
    label: message('Hidden sheets'),
    icon: <HideIcon size="sm" />,
    useEnabled: useHasHiddenSheets,
    items: [{type: 'custom', id: 'view.hidden-sheet-rows', render: close => <HiddenSheetRows close={close} />}],
  },
  {
    type: 'submenu',
    id: 'view.hide',
    label: message('Hide rows and columns'),
    icon: <HideIcon size="sm" />,
    edits: true,
    useEnabled: useEditing,
    items: [
      cmd('cells.hide-rows'),
      cmd('cells.hide-columns'),
      sep,
      cmd('cells.show-rows', {value: {all: true}, label: message('Show all rows'), icon: <ShowIcon size="sm" />}),
      cmd('cells.show-columns', {value: {all: true}, label: message('Show all columns'), icon: <ShowIcon size="sm" />}),
    ],
  },
  {
    type: 'submenu',
    id: 'view.zoom',
    label: message('Zoom'),
    icon: <ZoomIcon size="sm" />,
    items: [{type: 'custom', id: 'view.zoom-rows', render: close => <ZoomRows close={close} />}, sep, cmd('view.zoom-in', {icon: false}), cmd('view.zoom-out', {icon: false})],
  },
  cmd('view.full-screen'),
];

export const viewDomain: SheetsDomain = {
  commands: COMMANDS,
  subscriptions: [{name: 'asc_onZoomChanged', coalesce: true}],
  tools: {'view.zoom': ZoomControl},
  menus: {view: VIEW_MENU},
};
