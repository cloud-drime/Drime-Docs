import {EditIcon, FitPageIcon, FullscreenIcon, GridIcon, PaperIcon, RulerIcon, ShowIcon, SpellCheckIcon, ThumbnailsIcon, ZoomIcon, ZoomInIcon, ZoomOutIcon} from '@drime-docs/icons';
import {message, Trans} from '../../../i18n';
import {toast} from '../../../ui';
import {cmd, type CommandContext, type MenuNode, type OfficeCommand, sep} from '../../../commands/command';
import {type EditorMode, useEditorMode} from '../../../commands/command-context';
import {useEngine, useEngineValue} from '../../../engine/engine-context';
import {ZoomMenu} from '../../../shell/toolbar/zoom-menu';
import {OptionRow} from '../../../shell/menus/option-row';
import {type ModeOption, ModePicker, notifyViewMode} from '../../../shell/mode-picker';
import {matches, PHONE_QUERY, usePhone} from '../../../shell/responsive';
import type {SlidesDomain} from '../domain';
import {useSlideState, useSlideView} from '../slide-state';

export const GRID_VIEW = 'slide:grid';
const SPELLING = 'slide:spelling';
const ZOOM_FIT_PAGE = 2;
const ZOOM_PRESETS = [25, 50, 75, 100, 150, 200, 300];

function step(context: CommandContext, direction: 1 | -1) {
  void context.engine.client.host('viewZoomStep', direction);
}

export function useGridView() {
  return useEngineValue(GRID_VIEW, args => !!args[0], false);
}

function setPanes(context: CommandContext, values: {thumbnails?: boolean; notes?: boolean}) {
  return context.engine.client.host('slidePanes', values);
}

function toggleGrid({engine}: CommandContext) {
  engine.store.set(GRID_VIEW, !engine.store.get(GRID_VIEW)?.[0]);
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
    id: 'view.zoom-fit',
    label: message('Fit to window'),
    icon: <FitPageIcon size="sm" />,
    upstream: 'Statusbar.onBtnZoomToPage',
    useCommandState: () => ({checked: useEngineValue('asc_onZoomChange', args => args[1] === ZOOM_FIT_PAGE, false)}),
    run: ({engine}) => engine.client.host('viewZoom', 'page'),
  },
  {
    id: 'view.filmstrip',
    label: message('Show filmstrip'),
    icon: <ThumbnailsIcon size="sm" />,
    upstream: 'LeftMenu.onThumbnailsShow',
    useCommandState: () => {
      const phone = usePhone();
      const grid = useGridView();
      const thumbnails = useSlideState(state => state.thumbnails);
      return {checked: phone ? grid : thumbnails};
    },
    run: context => {
      if (matches(PHONE_QUERY)) return toggleGrid(context);
      return setPanes(context, {thumbnails: !(context.engine.store.get('slide:state')?.[0] as {thumbnails?: boolean} | undefined)?.thumbnails});
    },
  },
  {
    id: 'view.notes',
    label: message('Show speaker notes'),
    icon: <PaperIcon size="sm" />,
    upstream: 'ViewTab.onNotesClick',
    useCommandState: () => ({checked: useSlideState(state => state.notes)}),
    run: context => setPanes(context, {notes: !(context.engine.store.get('slide:state')?.[0] as {notes?: boolean} | undefined)?.notes}),
  },
  {
    id: 'view.grid',
    label: message('Grid view'),
    icon: <GridIcon size="sm" />,
    shortcut: {key: '1', mod: true, alt: true},
    upstream: 'ViewTab.onSlideSorter',
    useCommandState: () => ({checked: useGridView()}),
    run: toggleGrid,
  },
  {
    id: 'view.rulers',
    label: message('Show ruler'),
    icon: <RulerIcon size="sm" />,
    upstream: 'ViewTab.onRulersClick',
    useCommandState: () => ({checked: useSlideView(view => view.rulers, false)}),
    run: ({engine}) => engine.client.host('viewSet', 'rulers', !(engine.store.get('slide:view')?.[0] as {rulers?: boolean} | undefined)?.rulers),
  },
  {
    id: 'view.smart-guides',
    label: message('Smart guides'),
    upstream: 'ViewTab.onSmartGuidesClick',
    useCommandState: () => ({checked: useSlideView(view => view.smartGuides, true)}),
    run: ({engine}) => engine.client.host('viewSet', 'smartGuides', !(engine.store.get('slide:view')?.[0] as {smartGuides?: boolean} | undefined)?.smartGuides),
  },
  {
    id: 'tools.spelling',
    label: message('Check spelling'),
    icon: <SpellCheckIcon size="sm" />,
    upstream: 'LeftMenu.onSpellCheck',
    useCommandState: () => ({checked: useEngineValue(SPELLING, args => args[0] !== false, true)}),
    run: ({engine}) => {
      const next = engine.store.get(SPELLING)?.[0] === false;
      engine.store.set(SPELLING, next);
      return engine.client.call('asc_setSpellCheck', next);
    },
  },
  {
    id: 'view.full-screen',
    label: message('Full screen'),
    icon: <FullscreenIcon size="sm" />,
    upstream: 'LeftMenu.onFullScreen',
    run: () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}),
  },
];

function ZoomControl() {
  const engine = useEngine();
  const percent = useEngineValue('asc_onZoomChange', args => Math.round(Number(args[0] ?? 100)), 100);
  const fit = useEngineValue('asc_onZoomChange', args => args[1] === ZOOM_FIT_PAGE, false);
  const lead: MenuNode[] = [
    {
      type: 'custom',
      id: 'view-zoom-fit',
      render: close => (
        <OptionRow
          label={<Trans message="Fit to window" />}
          checked={fit}
          onSelect={() => {
            close();
            void engine.client.host('viewZoom', 'page');
          }}
        />
      ),
    },
    sep,
  ];
  return <ZoomMenu percent={percent} selected={fit ? null : percent} width={180} idPrefix="view-zoom" lead={lead} presets={ZOOM_PRESETS} onZoom={value => void engine.client.host('viewZoom', value)} />;
}

type SlidesMode = Extract<EditorMode, 'edit' | 'view'>;

const MODES: ModeOption<SlidesMode>[] = [
  {id: 'edit', label: message('Edit'), description: message('Change the presentation directly'), icon: <EditIcon size="sm" />},
  {id: 'view', label: message('View'), description: message('Read without changing anything'), icon: <ShowIcon size="sm" />},
];

const VIEW_TOAST = 'slides-view-mode';

export function SlidesModeSelector({canEdit}: {canEdit: boolean}) {
  const engine = useEngine();
  const mode = useEditorMode();
  const apply = (next: SlidesMode) => {
    engine.store.set('docs:mode', next);
    void engine.client.host('viewReadOnly', next === 'view').catch(() => {});
    if (next === 'view') {
      notifyViewMode(VIEW_TOAST, () => {
        engine.store.set('docs:mode', 'edit');
        void engine.client.host('viewReadOnly', false).catch(() => {});
        engine.focus();
      });
    } else {
      toast.dismiss(VIEW_TOAST);
    }
    engine.focus();
  };
  const current = canEdit ? (MODES.find(item => item.id === mode) ?? MODES[1]) : MODES[1];
  return <ModePicker current={current} options={MODES} fixed={!canEdit} onSelect={next => next !== mode && apply(next)} />;
}

const ZOOM_SUBMENU: MenuNode = {
  type: 'submenu',
  id: 'view.zoom',
  label: message('Zoom'),
  icon: <ZoomIcon size="sm" />,
  items: [cmd('view.zoom-fit'), sep, cmd('view.zoom-in', {icon: false}), cmd('view.zoom-out', {icon: false})],
};

export const viewDomain: SlidesDomain = {
  commands: COMMANDS,
  subscriptions: [{name: 'asc_onZoomChange', coalesce: true}],
  tools: {'view.zoom': ZoomControl},
  menus: {
    view: [cmd('view.grid'), sep, cmd('view.rulers'), cmd('view.smart-guides'), sep, cmd('view.notes'), cmd('view.filmstrip'), sep, ZOOM_SUBMENU, cmd('view.full-screen')],
    tools: [cmd('tools.spelling')],
  },
};
