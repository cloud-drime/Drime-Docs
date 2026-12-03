import {ArrowDownIcon, ArrowUpIcon, CopyIcon, DeleteIcon, HideIcon, PageBackgroundIcon, PlusIcon, ShowIcon, ThemeIcon, ThumbnailsIcon} from '@drime-docs/icons';
import {message, Trans} from '../../../i18n';
import {cmd, type MenuNode, type OfficeCommand, sep} from '../../../commands/command';
import {useEngine} from '../../../engine/engine-context';
import {lazyComponent} from '../../../shell/deferred';
import {ToolButton, ToolDropdown} from '../../../shell/toolbar/toolbar-kit';
import type {SlidesDomain} from '../domain';
import {useEditing, useSlideState} from '../slide-state';
import {LayoutGrid} from './layout-grid';
import {TextToolButton} from '../text-tool-button';
import {PLACE_COMMANDS, SlidePlace} from './slide-place';

const LayoutPanel = lazyComponent(() => import('./slide-panels').then(module => module.LayoutPanel));
const BackgroundPanel = lazyComponent(() => import('./background-panel').then(module => module.BackgroundPanel));
const ThemePanel = lazyComponent(() => import('./theme-panel').then(module => module.ThemePanel));

const useAnySlide = () => useSlideState(state => state.count > 0);
const useSelectionHidden = () => useSlideState(state => state.selected.length > 0 && state.selected.every(index => state.hidden[index]));

const COMMANDS: OfficeCommand[] = [
  {
    id: 'slides.new',
    label: message('New slide'),
    icon: <PlusIcon size="sm" />,
    shortcut: {key: 'M', mod: true},
    edits: true,
    upstream: 'Toolbar.onAddSlide',
    run: ({engine}, layout?: number) => engine.client.host('slideAdd', layout),
  },
  {
    id: 'slides.duplicate',
    label: message('Duplicate slide'),
    icon: <CopyIcon size="sm" />,
    shortcut: {key: 'D', mod: true},
    edits: true,
    upstream: 'DocumentHolder.onDuplicateSlide',
    useCommandState: () => ({enabled: useAnySlide()}),
    run: ({engine}) => engine.client.host('slideDuplicate'),
  },
  {
    id: 'slides.delete',
    label: message('Delete slide'),
    icon: <DeleteIcon size="sm" />,
    edits: true,
    upstream: 'DocumentHolder.onDeleteSlide',
    useCommandState: () => ({enabled: useAnySlide()}),
    run: ({engine}) => engine.client.host('slideDelete'),
  },
  {
    id: 'slides.hide',
    label: message('Hide slide'),
    icon: <HideIcon size="sm" />,
    edits: true,
    upstream: 'DocumentHolder.onToggleHideSlide',
    useCommandState: () => {
      const hidden = useSelectionHidden();
      return {enabled: useAnySlide(), label: hidden ? message('Show slide') : message('Hide slide'), icon: hidden ? <ShowIcon size="sm" /> : <HideIcon size="sm" />};
    },
    run: ({engine}) => {
      const state = engine.store.get('slide:state')?.[0] as {selected: number[]; hidden: boolean[]} | undefined;
      const hidden = !!state && state.selected.length > 0 && state.selected.every(index => state.hidden[index]);
      return engine.client.host('slideHide', !hidden);
    },
  },
  {
    id: 'slides.move-up',
    label: message('Move slide up'),
    icon: <ArrowUpIcon size="sm" />,
    edits: true,
    upstream: 'DocumentHolder.onMoveSlideToStart',
    useCommandState: () => ({enabled: useSlideState(state => state.selected.length > 0 && !state.selected.includes(0))}),
    run: ({engine}) => engine.client.host('slideMove', 'up'),
  },
  {
    id: 'slides.move-down',
    label: message('Move slide down'),
    icon: <ArrowDownIcon size="sm" />,
    edits: true,
    upstream: 'DocumentHolder.onMoveSlideToEnd',
    useCommandState: () => ({enabled: useSlideState(state => state.selected.length > 0 && !state.selected.includes(state.count - 1))}),
    run: ({engine}) => engine.client.host('slideMove', 'down'),
  },
  {
    id: 'slides.move-start',
    label: message('Move to beginning'),
    edits: true,
    upstream: 'DocumentHolder.onMoveSlideToStart',
    useCommandState: () => ({enabled: useSlideState(state => state.selected.length > 0 && !state.selected.includes(0))}),
    run: ({engine}) => engine.client.host('slideMove', 'start'),
  },
  {
    id: 'slides.move-end',
    label: message('Move to end'),
    edits: true,
    upstream: 'DocumentHolder.onMoveSlideToEnd',
    useCommandState: () => ({enabled: useSlideState(state => state.selected.length > 0 && !state.selected.includes(state.count - 1))}),
    run: ({engine}) => engine.client.host('slideMove', 'end'),
  },
  {
    id: 'slides.select-all',
    label: message('Select all slides'),
    upstream: 'DocumentHolder.onSelectAllSlides',
    run: ({engine}) => engine.client.host('slideSelectAll'),
  },
  {
    id: 'slides.apply-layout',
    label: message('Apply layout'),
    edits: true,
    upstream: 'Toolbar.onChangeSlide',
    run: ({engine}, layout: number) => engine.client.host('slideApplyLayout', layout),
  },
  {
    id: 'slides.layout-panel',
    label: message('Layout'),
    icon: <ThumbnailsIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.btnChangeSlide',
    run: ({open}) => open('panel:layout'),
  },
  {
    id: 'slides.background',
    label: message('Background'),
    icon: <PageBackgroundIcon size="sm" />,
    edits: true,
    upstream: 'RightMenu.SlideSettings',
    run: ({open}) => open('panel:background'),
  },
  {
    id: 'slides.theme',
    label: message('Theme'),
    icon: <ThemeIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onChangeTheme',
    run: ({open}) => open('panel:theme'),
  },
];

function NewSlideControl() {
  const engine = useEngine();
  const editing = useEditing();
  return (
    <>
      <ToolButton id="slides.new" />
      <ToolDropdown label={<Trans message="New slide with layout" />} name="new-slide-layout" trigger={null} width={420} disabled={!editing}>
        {close => (
          <div className="p-6">
            <LayoutGrid
              onPick={layout => {
                close();
                void engine.client.host('slideAdd', layout.index);
              }}
            />
          </div>
        )}
      </ToolDropdown>
    </>
  );
}

const LAYOUT_SUBMENU: MenuNode = {
  type: 'submenu',
  id: 'slides.apply-layout-menu',
  label: message('Apply layout'),
  icon: <ThumbnailsIcon size="sm" />,
  edits: true,
  items: [{type: 'custom', id: 'slides.layout-grid', render: close => <LayoutMenuGrid close={close} />}],
};

const NEW_LAYOUT_SUBMENU: MenuNode = {
  type: 'submenu',
  id: 'slides.new-layout-menu',
  label: message('New slide with layout'),
  icon: <ThumbnailsIcon size="sm" />,
  edits: true,
  items: [{type: 'custom', id: 'slides.new-layout-grid', render: close => <LayoutMenuGrid close={close} adds />}],
};

const MOVE_SUBMENU: MenuNode = {
  type: 'submenu',
  id: 'slides.move',
  label: message('Move slide'),
  icon: <ArrowUpIcon size="sm" />,
  edits: true,
  items: [cmd('slides.move-up'), cmd('slides.move-down'), sep, cmd('slides.move-start'), cmd('slides.move-end')],
};

export const FILMSTRIP_MENU: MenuNode[] = [cmd('slides.new'), NEW_LAYOUT_SUBMENU, sep, cmd('slides.select-all')];

function LayoutMenuGrid({close, adds}: {close: () => void; adds?: boolean}) {
  const engine = useEngine();
  return (
    <div className="w-[400px] p-6">
      <LayoutGrid
        onPick={layout => {
          close();
          void engine.client.host(adds ? 'slideAdd' : 'slideApplyLayout', layout.index);
        }}
      />
    </div>
  );
}

export const slidesDomain: SlidesDomain = {
  commands: [...COMMANDS, ...PLACE_COMMANDS],
  subscriptions: [],
  runtime: SlidePlace,
  tools: {
    'slides.new': NewSlideControl,
    'slides.background': () => <TextToolButton id="slides.background" panel="background" />,
    'slides.layout-panel': () => <TextToolButton id="slides.layout-panel" panel="layout" />,
    'slides.theme': () => <TextToolButton id="slides.theme" panel="theme" />,
  },
  panels: {layout: LayoutPanel, background: BackgroundPanel, theme: ThemePanel},
  menus: {
    slide: [
      cmd('slides.new'),
      cmd('slides.duplicate'),
      cmd('slides.delete'),
      cmd('slides.hide'),
      MOVE_SUBMENU,
      sep,
      cmd('slides.background'),
      LAYOUT_SUBMENU,
      cmd('slides.theme'),
    ],
    insert: [cmd('slides.new')],
    thumbnail: [
      cmd('slides.new'),
      cmd('slides.duplicate'),
      cmd('slides.hide'),
      cmd('slides.delete'),
      sep,
      cmd('slides.background'),
      LAYOUT_SUBMENU,
      cmd('slides.theme'),
      sep,
      MOVE_SUBMENU,
      sep,
      cmd('slides.copy-link'),
    ],
  },
  preload: () => {
    LayoutPanel.preload();
    BackgroundPanel.preload();
    ThemePanel.preload();
  },
};
