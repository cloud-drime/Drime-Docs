import {useEffect} from 'react';
import {MagicWandIcon, MonitorIcon, PlayIcon, SwapIcon} from '@drime-docs/icons';
import {message} from '../../../i18n';
import {cmd, type CommandContext, type OfficeCommand} from '../../../commands/command';
import {useEngine, useEngineValue} from '../../../engine/engine-context';
import {lazyComponent} from '../../../shell/deferred';
import type {SlidesDomain} from '../domain';
import {useSlideState} from '../slide-state';
import {TextToolButton} from '../text-tool-button';
import {useMotionState} from './motion-state';
import {openPresenter, PRESENTER_KEY} from './presenter-open';

const MotionPanel = lazyComponent(() => import('./motion-panel').then(module => module.MotionPanel));
const PresenterWindow = lazyComponent<{target: Window}>(() => import('./presenter-window').then(module => module.PresenterWindow));

type Focus = 'transition' | 'animations';

function openMotion({engine, open}: CommandContext, focus: Focus) {
  const opened = !!engine.store.get('motion:open')?.[0];
  const current = engine.store.get('motion:focus')?.[0];
  engine.store.set('motion:focus', focus);
  if (!opened || current === focus) open('panel:motion');
}

const useAnySlide = () => useSlideState(state => state.count > 0);

const COMMANDS: OfficeCommand[] = [
  {
    id: 'slides.transition',
    label: message('Transition'),
    icon: <SwapIcon size="sm" />,
    edits: true,
    upstream: 'Transitions.onEffectSelect',
    useCommandState: () => ({enabled: useAnySlide()}),
    run: context => openMotion(context, 'transition'),
  },
  {
    id: 'object.animate',
    label: message('Animate'),
    icon: <MagicWandIcon size="sm" />,
    edits: true,
    upstream: 'Animation.onAddAnimation',
    run: context => openMotion(context, 'animations'),
  },
  {
    id: 'motion.panel',
    label: message('Animation'),
    icon: <MagicWandIcon size="sm" />,
    edits: true,
    upstream: 'Animation.onAnimationPane',
    useCommandState: () => ({enabled: useAnySlide()}),
    run: context => openMotion(context, 'animations'),
  },
  {
    id: 'motion.add',
    label: message('Animation'),
    icon: <MagicWandIcon size="sm" />,
    edits: true,
    upstream: 'Animation.onAddAnimation',
    useCommandState: () => ({enabled: useMotionState().hasSelection}),
    run: context => openMotion(context, 'animations'),
  },
  {
    id: 'present.from-current',
    label: message('Slideshow'),
    icon: <PlayIcon size="sm" />,
    upstream: 'Toolbar.onPreviewBtnClick',
    useCommandState: () => ({enabled: useAnySlide()}),
    run: ({engine}) => engine.client.host('presentStart', 'current'),
  },
  {
    id: 'present.from-beginning',
    label: message('Slideshow from the beginning'),
    icon: <PlayIcon size="sm" />,
    upstream: 'Toolbar.onPreviewItemClick',
    useCommandState: () => ({enabled: useAnySlide()}),
    run: ({engine}) => engine.client.host('presentStart', 'beginning'),
  },
  {
    id: 'present.presenter',
    label: message('Presenter view'),
    icon: <MonitorIcon size="sm" />,
    upstream: 'Toolbar.onPreviewItemClick',
    useCommandState: () => ({enabled: useAnySlide()}),
    run: ({engine}) => openPresenter(engine),
  },
];

function MotionRuntime() {
  const engine = useEngine();
  useEffect(
    () =>
      engine.store.subscribe('slide:motion-focus', () => {
        if (engine.store.get('slide:motion-focus')?.[0]) engine.store.set('motion:focus', 'animations');
      }),
    [engine],
  );
  const target = useEngineValue(PRESENTER_KEY, args => (args[0] as Window | null | undefined) ?? null, null);
  return target ? <PresenterWindow target={target} /> : null;
}

export const motionDomain: SlidesDomain = {
  commands: COMMANDS,
  subscriptions: [],
  tools: {
    'slides.transition': () => <TextToolButton id="slides.transition" panel="motion" />,
    'object.animate': () => <TextToolButton id="object.animate" panel="motion" />,
  },
  panels: {motion: MotionPanel},
  menus: {
    slide: [cmd('slides.transition')],
    view: [cmd('present.from-current'), cmd('present.presenter'), cmd('motion.panel')],
    insert: [cmd('motion.add')],
    thumbnail: [cmd('slides.transition')],
    canvas: [cmd('object.animate')],
  },
  runtime: MotionRuntime,
  preload: () => {
    MotionPanel.preload();
  },
};
