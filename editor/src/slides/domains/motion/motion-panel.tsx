import {type CSSProperties, memo, type ReactNode, useEffect, useMemo, useRef, useState} from 'react';
import clsx from 'clsx';
import {AnimatePresence, m, Reorder, useDragControls} from 'framer-motion';
import {ArrowLeftIcon, ArrowRightIcon, DeleteIcon, DragHandleIcon, MagicWandIcon, PlayIcon, PlusIcon, SwapIcon} from '@drime-docs/icons';
import {message, type MessageDescriptor, Trans, useTrans} from '../../../i18n';
import {Button, Checkbox, IconButton, Option, PillTabs, SegmentedControl, Select, Slider, Tooltip} from '../../../ui';
import {useEngine, useEngineValue} from '../../../engine/engine-context';
import {PanelFrame} from '../../../shell/panels/panel-frame';
import {NumberField} from '../../../shell/number-field';
import {ColorPicker} from '../../../shell/color/color-picker';
import {useEditing} from '../slide-state';
import {EFFECTS, type EffectDef, type EffectGroup, FAMILIES, GROUPS, LEVELS, type Level, SHAPE_TYPES, TRANSITION_GROUPS, TRANSITION_OPTIONS, TRANSITIONS, type TransitionDef} from './catalogue';
import {type MotionConstants, type MotionEffect, type MotionState, useMotionConstants, useMotionPreviewing, useMotionState} from './motion-state';
import {effectFor, groupOfClass, optionName, transitionFor} from './motion-lookup';
import {EffectPreview, TransitionPreview} from './previews';
import {AfterStartIcon, ClickStartIcon, StopIcon, WithStartIcon} from './icons';

type Tab = 'transition' | 'animations';

const SECONDS = (ms: number | null | undefined) => (typeof ms === 'number' && ms >= 0 ? Math.round(ms / 100) / 10 : 0);
const LEVEL_ORDER: Level[] = ['basic', 'subtle', 'moderate', 'exciting', 'lines', 'special'];
const DURATION_MAX = 10;

function useSlideImages(indices: number[], width: number) {
  const engine = useEngine();
  const [images, setImages] = useState<Record<number, string>>({});
  const key = indices.join(',');
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void engine.client
        .host<Record<number, string>>('slideImages', key.split(',').map(Number), width)
        .then(result => !cancelled && setImages(result))
        .catch(() => {});
    }, 120);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [engine, key, width]);
  return images;
}

function cssColour(name: string, alpha = 1) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value ? `rgb(${value} / ${alpha})` : undefined;
}

export function MotionPanel() {
  const engine = useEngine();
  const {trans} = useTrans();
  const state = useMotionState();
  const constants = useMotionConstants();
  const focus = useEngineValue('motion:focus', args => (args[0] as Tab | undefined) ?? 'transition', 'transition' as Tab);
  const [tab, setTab] = useState<Tab>(focus);

  useEffect(() => setTab(focus), [focus]);

  useEffect(() => {
    engine.store.set('motion:open', true);
    void engine.client.host('motionState').then(value => engine.store.set('slide:motion', value)).catch(() => {});
    void engine.client
      .host('motionMarks', true, {
        fill: cssColour('--docs-paper'),
        ink: cssColour('--docs-fg-base', 0.86),
        line: cssColour('--docs-fg-base', 0.1),
        accent: cssColour('--docs-primary'),
        glow: cssColour('--docs-primary', 0.35),
        entrance: cssColour('--docs-primary'),
      })
      .catch(() => {});
    return () => {
      engine.store.set('motion:open', false);
      void engine.client.host('motionMarks', false).catch(() => {});
    };
  }, [engine]);

  return (
    <PanelFrame title={<Trans message="Animation" />} icon={<MagicWandIcon size="sm" />}>
      <div className="flex-shrink-0 px-16 pb-12 pt-16">
        <PillTabs<Tab>
          size="sm"
          fullWidth
          aria-label={trans(message('Animation'))}
          value={tab}
          onChange={setTab}
          items={[
            {key: 'transition', label: <Trans message="Transition" />},
            {key: 'animations', label: <Trans message="Objects" />},
          ]}
        />
      </div>
      <div className="relative min-h-0 flex-auto overflow-hidden">
        <AnimatePresence initial={false} mode="popLayout">
          <m.div
            key={tab}
            className="docs-scrollbar absolute inset-0 overflow-y-auto"
            initial={{opacity: 0, x: tab === 'transition' ? -16 : 16}}
            animate={{opacity: 1, x: 0}}
            exit={{opacity: 0, x: tab === 'transition' ? -16 : 16}}
            transition={{duration: 0.22, ease: [0.22, 1, 0.36, 1]}}
          >
            {constants && (tab === 'transition' ? <TransitionTab state={state} constants={constants} /> : <AnimationsTab state={state} constants={constants} />)}
          </m.div>
        </AnimatePresence>
      </div>
    </PanelFrame>
  );
}

function SectionTitle({children, end}: {children: ReactNode; end?: ReactNode}) {
  return (
    <div className="flex min-h-28 items-center justify-between gap-8">
      <h3 className="text-[13px] font-semibold text-main">{children}</h3>
      {end}
    </div>
  );
}

function TransitionTab({state, constants}: {state: MotionState; constants: MotionConstants}) {
  const engine = useEngine();
  const {trans} = useTrans();
  const editing = useEditing();
  const current = transitionFor(constants, state.transition);
  const option = optionName(constants, state.transition?.option ?? null);
  const slide = state.slide;
  const images = useSlideImages(slide > 0 ? [slide - 1, slide] : [slide], 200);
  const [replay, setReplay] = useState(0);
  const [duration, setDuration] = useState(SECONDS(state.transition?.duration));
  const disabled = !editing || state.locked.transition;
  const none = current.key === 'none';

  useEffect(() => setDuration(SECONDS(state.transition?.duration)), [state.transition?.duration]);

  const apply = (values: Record<string, unknown>) => void engine.client.host('motionTransition', values).catch(() => {});

  const pick = (item: TransitionDef) => {
    const keep = option && item.options.includes(option) ? option : item.options[0];
    const type = item.key === 'shape' && keep ? SHAPE_TYPES[keep] : item.type;
    const values: Record<string, unknown> = {type: constants.transitions[type]};
    if (keep && constants.options[keep] !== undefined) values.option = constants.options[keep];
    if (item.key !== 'none' && !state.transition?.duration) values.duration = 1000;
    apply(values);
    setReplay(value => value + 1);
  };

  const pickOption = (name: string) => {
    const values: Record<string, unknown> = {option: constants.options[name]};
    if (current.key === 'shape') values.type = constants.transitions[SHAPE_TYPES[name]];
    apply(values);
    setReplay(value => value + 1);
  };

  const direction = option ? TRANSITION_OPTIONS[option]?.direction : undefined;
  const options = current.options.filter(name => constants.options[name] !== undefined);

  return (
    <div className="flex flex-col gap-16 px-16 pb-16" data-motion-transition={current.key}>
      <div className="flex flex-col gap-10">
        <HeroTransition key={`${current.key}:${replay}`} item={current} from={images[slide - 1]} to={images[slide]} direction={direction} />
        <div className="flex items-center gap-8">
          <div className="min-w-0 flex-auto">
            <div className="truncate text-sm font-semibold text-main">
              <Trans {...current.label} />
            </div>
            <div className="truncate text-xs text-muted">{none ? <Trans message="No transition on this slide" /> : option && TRANSITION_OPTIONS[option] ? <Trans {...TRANSITION_OPTIONS[option].label} /> : null}</div>
          </div>
          <Button variant="outline" size="sm" className="gap-6" disabled={none} onClick={() => void engine.client.host('motionTransitionPlay').catch(() => {})} data-motion-play>
            <PlayIcon size="xs" />
            <Trans message="Preview" />
          </Button>
        </div>
      </div>

      {options.length > 0 && (
        <section className="flex flex-col gap-8">
          <SectionTitle>
            <Trans message="Effect options" />
          </SectionTitle>
          <OptionChips options={options.map(name => ({value: name, label: TRANSITION_OPTIONS[name]?.label ?? message(name), direction: TRANSITION_OPTIONS[name]?.direction}))} value={option} disabled={disabled} onPick={pickOption} />
        </section>
      )}

      {!none && (
        <section className="flex flex-col gap-10">
          <SectionTitle end={<span className="text-xs tabular-nums text-muted">{duration.toFixed(1)} s</span>}>
            <Trans message="Duration" />
          </SectionTitle>
          <Slider
            aria-label={trans(message('Duration'))}
            value={Math.min(duration, DURATION_MAX)}
            min={0}
            max={DURATION_MAX}
            step={0.1}
            size="xs"
            disabled={disabled}
            onChange={setDuration}
            onChangeEnd={value => apply({duration: Math.round(value * 1000)})}
          />
        </section>
      )}

      <section className="flex flex-col gap-10">
        <SectionTitle>
          <Trans message="Advance slide" />
        </SectionTitle>
        <Checkbox size="sm" checked={state.transition?.onClick !== false} disabled={disabled} onChange={event => apply({onClick: event.target.checked})}>
          <Trans message="On click" />
        </Checkbox>
        <div className="flex items-center gap-10">
          <Checkbox size="sm" checked={!!state.transition?.after} disabled={disabled} onChange={event => apply({after: event.target.checked})}>
            <Trans message="After" />
          </Checkbox>
          <NumberField
            ariaLabel={trans(message('Advance after'))}
            value={SECONDS(state.transition?.delay)}
            suffix=" s"
            min={0}
            max={300}
            step={0.5}
            decimals={1}
            size="sm"
            className="w-[96px]"
            disabled={disabled || !state.transition?.after}
            onChange={value => apply({delay: Math.round(value * 1000)})}
          />
        </div>
      </section>

      <Button variant="outline" size="sm" disabled={disabled} onClick={() => void engine.client.host('motionTransitionAll').catch(() => {})} data-motion-apply-all>
        <Trans message="Apply to all slides" />
      </Button>

      <div className="flex flex-col gap-16" style={{'--mtr-from': images[slide - 1] ? `url(${images[slide - 1]})` : undefined, '--mtr-to': images[slide] ? `url(${images[slide]})` : undefined} as CSSProperties}>
        {TRANSITION_GROUPS.map(group => (
          <section key={group.key} className="flex flex-col gap-8">
            <SectionTitle>
              <Trans {...group.label} />
            </SectionTitle>
            <div className="grid grid-cols-3 gap-8">
              {TRANSITIONS.filter(item => item.group === group.key && constants.transitions[item.type] !== undefined).map(item => (
                <button
                  key={item.key}
                  type="button"
                  disabled={disabled}
                  data-transition={item.key}
                  aria-pressed={current.key === item.key}
                  className="mtr-trigger docs-press group flex min-w-0 flex-col gap-4 text-left outline-none disabled:opacity-50"
                  onMouseDown={event => event.preventDefault()}
                  onClick={() => pick(item)}
                >
                  <span
                    className={clsx(
                      'block overflow-hidden rounded-lg border transition-shadow duration-150',
                      current.key === item.key ? 'border-transparent ring-2 ring-primary ring-offset-2 ring-offset-paper' : 'border-divider group-hover:ring-2 group-hover:ring-divider group-focus-visible:ring-2 group-focus-visible:ring-primary/40',
                    )}
                  >
                    <TransitionPreview look={item.look} playing={false} />
                  </span>
                  <span className="truncate px-2 text-xs text-main">
                    <Trans {...item.label} />
                  </span>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

function HeroTransition({item, from, to, direction}: {item: TransitionDef; from?: string; to?: string; direction?: number}) {
  const [playing, setPlaying] = useState(item.key !== 'none');
  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => setPlaying(false), 1650);
    return () => window.clearTimeout(timer);
  }, [playing]);
  return (
    <div className="overflow-hidden rounded-xl border border-divider" onPointerEnter={() => setPlaying(true)} onPointerLeave={() => setPlaying(false)}>
      <TransitionPreview look={item.look} from={from} to={to} direction={direction} playing={playing} />
    </div>
  );
}

function DirectionGlyph({direction}: {direction?: number}) {
  if (direction === undefined) return null;
  return (
    <span className="flex flex-shrink-0 transition-transform duration-200" style={{transform: `rotate(${direction}deg)`}}>
      <ArrowRightIcon size="xs" />
    </span>
  );
}

function OptionChips({options, value, disabled, onPick}: {options: {value: string; label: MessageDescriptor; direction?: number}[]; value: string | null; disabled?: boolean; onPick: (value: string) => void}) {
  return (
    <div className="grid grid-cols-2 gap-6" role="radiogroup">
      {options.map(item => (
        <button
          key={item.value}
          type="button"
          role="radio"
          aria-checked={value === item.value}
          disabled={disabled}
          data-option={item.value}
          className={clsx(
            'docs-press flex h-32 min-w-0 items-center gap-6 rounded-lg px-8 text-left text-xs outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-50',
            value === item.value ? 'bg-selected font-semibold text-main' : 'text-main hover:bg-hover',
          )}
          onMouseDown={event => event.preventDefault()}
          onClick={() => onPick(item.value)}
        >
          <DirectionGlyph direction={item.direction} />
          <span className="truncate">
            <Trans {...item.label} />
          </span>
        </button>
      ))}
    </div>
  );
}

interface Picker {
  mode: 'add' | 'replace';
  group: EffectGroup;
}

const rowKey = (effects: MotionEffect[]) => {
  const seen = new Map<string, number>();
  return effects.map(effect => {
    const base = `${effect.target}:${effect.presetClass}:${effect.preset}`;
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return `${base}:${count}`;
  });
};

function AnimationsTab({state, constants}: {state: MotionState; constants: MotionConstants}) {
  const engine = useEngine();
  const {trans} = useTrans();
  const editing = useEditing();
  const previewing = useMotionPreviewing();
  const [picker, setPicker] = useState<Picker | null>(null);
  const keys = useMemo(() => rowKey(state.effects), [state.effects]);
  const [order, setOrder] = useState(keys);
  const latest = useRef(keys);
  const disabled = !editing || state.locked.timing;
  const selected = state.effects.filter(effect => effect.selected);
  const focused = selected.length === 1 ? selected[0] : null;

  useEffect(() => {
    latest.current = keys;
    setOrder(keys);
  }, [keys]);

  const reorder = (next: string[]) => {
    latest.current = next;
    setOrder(next);
  };

  const commit = (key: string) => {
    const from = keys.indexOf(key);
    const to = latest.current.indexOf(key);
    if (from < 0 || to < 0 || from === to) return;
    void engine.client.host('motionMove', state.effects[from].id, to - from).catch(() => setOrder(keys));
  };

  const add = (effect: EffectDef, mode: Picker['mode']) => {
    const option = effect.options?.find(item => item.default) ?? effect.options?.[0];
    void engine.client
      .host('motionAdd', {
        presetClass: constants.format[GROUPS.find(group => group.key === effect.group)!.presetClass],
        preset: constants.format[effect.preset],
        subtype: option ? constants.format[option.value] ?? 0 : 0,
        replace: mode === 'replace',
        preview: true,
      })
      .catch(() => {});
    setPicker(null);
  };

  return (
    <div className="relative flex min-h-full flex-col">
      <div className="flex flex-col gap-12 px-16 pb-16">
        <div className="flex items-center gap-8">
          <Tooltip label={state.hasSelection ? <Trans message="Add an animation to the selected object" /> : <Trans message="Select an object on the slide first" />}>
            <Button variant="flat" color="primary" size="sm" className="flex-auto gap-6" disabled={disabled || !state.hasSelection} onClick={() => setPicker({mode: 'add', group: 'entrance'})} data-motion-add>
              <PlusIcon size="xs" />
              <Trans message="Add animation" />
            </Button>
          </Tooltip>
          <Tooltip label={previewing ? <Trans message="Stop" /> : <Trans message="Play all animations" />}>
            <IconButton variant="outline" size="sm" disabled={!state.effects.length} aria-label={trans(message('Play all animations'))} onClick={() => void engine.client.host('motionPreview', []).catch(() => {})} data-motion-play-all>
              {previewing ? <StopIcon /> : <PlayIcon />}
            </IconButton>
          </Tooltip>
        </div>

        {state.effects.length === 0 ? (
          <EmptyAnimations />
        ) : (
          <Reorder.Group axis="y" values={order} onReorder={reorder} className="flex flex-col gap-6" data-motion-list>
            {order.map(key => {
              const index = keys.indexOf(key);
              const effect = state.effects[index];
              if (!effect) return null;
              return (
                <EffectRow
                  key={key}
                  rowKey={key}
                  effect={effect}
                  position={index}
                  count={state.effects.length}
                  constants={constants}
                  objects={state.objects}
                  expanded={focused?.id === effect.id}
                  disabled={disabled}
                  onDrop={() => commit(key)}
                  onChange={() => setPicker({mode: 'replace', group: groupOfClass(constants, effect.presetClass) ?? 'entrance'})}
                  onPickSibling={sibling => add(sibling, 'replace')}
                />
              );
            })}
          </Reorder.Group>
        )}
      </div>

      <AnimatePresence>
        {picker && (
          <m.div
            key="picker"
            className="absolute inset-0 z-10 bg-paper"
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            transition={{duration: 0.1}}
          >
            <EffectPicker constants={constants} picker={picker} current={picker.mode === 'replace' ? focused : null} onPick={effect => add(effect, picker.mode)} onClose={() => setPicker(null)} />
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function EmptyAnimations() {
  const sample = EFFECTS.find(effect => effect.preset === 'ENTRANCE_FLY_IN_FROM')!;
  return (
    <div className="flex flex-col items-center gap-12 rounded-xl border border-dashed border-divider px-20 py-24 text-center" data-motion-empty>
      <EffectPreview effect={sample} playing className="w-[120px] rounded-lg bg-alt" />
      <p className="text-sm text-muted">
        <Trans message="Select an object on the slide, then add an animation. Numbers on the slide show the order." />
      </p>
    </div>
  );
}

const START_ICONS = [ClickStartIcon, WithStartIcon, AfterStartIcon];

function EffectRow({
  rowKey,
  effect,
  position,
  count,
  constants,
  objects,
  expanded,
  disabled,
  onDrop,
  onChange,
  onPickSibling,
}: {
  rowKey: string;
  effect: MotionEffect;
  position: number;
  count: number;
  constants: MotionConstants;
  objects: string[];
  expanded: boolean;
  disabled: boolean;
  onDrop: () => void;
  onChange: () => void;
  onPickSibling: (effect: EffectDef) => void;
}) {
  const engine = useEngine();
  const controls = useDragControls();
  const {trans} = useTrans();
  const def = effectFor(constants, effect);
  const starts = [constants.format.NODE_TYPE_CLICKEFFECT, constants.format.NODE_TYPE_WITHEFFECT, constants.format.NODE_TYPE_AFTEREFFECT];
  const StartIcon = START_ICONS[Math.max(0, starts.indexOf(effect.start))];
  const select = () => void engine.client.host('motionSelect', [effect.id], true).catch(() => {});

  return (
    <Reorder.Item value={rowKey} dragListener={false} dragControls={controls} onDragEnd={onDrop} className="motion-card-enter relative" data-motion-effect={effect.id} data-selected={expanded || undefined}>
      <div className={clsx('overflow-hidden rounded-xl border transition-colors duration-150', expanded ? 'border-divider bg-paper shadow-sm' : 'border-transparent bg-alt hover:bg-hover')}>
        <div className="flex h-48 items-center gap-8 pl-4 pr-8">
          <button
            type="button"
            aria-label={trans(message('Drag to reorder'))}
            disabled={disabled}
            className="flex h-32 w-20 flex-shrink-0 cursor-grab items-center justify-center rounded-md text-muted outline-none hover:text-main active:cursor-grabbing disabled:cursor-default"
            onPointerDown={event => !disabled && controls.start(event)}
          >
            <DragHandleIcon size="xs" />
          </button>
          <span className="flex h-22 min-w-[22px] flex-shrink-0 items-center justify-center rounded-md bg-paper px-4 text-[11px] font-semibold tabular-nums text-main shadow-[0_0_0_1px_rgb(0_0_0/0.08)]">
            {effect.index === null ? '⚡' : effect.index}
          </span>
          <button type="button" className="flex min-w-0 flex-auto items-center gap-8 text-left outline-none" onMouseDown={event => event.preventDefault()} onClick={select} data-motion-row>
            {def && <EffectPreview effect={def} playing={false} className="w-[36px] flex-shrink-0 rounded-md bg-paper" />}
            <span className="min-w-0 flex-auto">
              <span className="block truncate text-[13px] font-medium text-main">{def ? <Trans {...def.label} /> : <Trans message="Animation" />}</span>
              <span className="block truncate text-xs text-muted">{effect.text || effect.name}</span>
            </span>
          </button>
          <StartIcon size="xs" className="flex-shrink-0 text-muted" />
          <span className="w-[34px] flex-shrink-0 text-right text-[11px] tabular-nums text-muted">{SECONDS(effect.duration).toFixed(1)}s</span>
        </div>
        <AnimatePresence initial={false}>
          {expanded && (
            <m.div key="editor" initial={{height: 0, opacity: 0}} animate={{height: 'auto', opacity: 1}} exit={{height: 0, opacity: 0}} transition={{duration: 0.24, ease: [0.22, 1, 0.36, 1]}}>
              <EffectEditor effect={effect} def={def} position={position} count={count} constants={constants} objects={objects} disabled={disabled} onChange={onChange} onPickSibling={onPickSibling} />
            </m.div>
          )}
        </AnimatePresence>
      </div>
    </Reorder.Item>
  );
}

function Field({label, children}: {label: ReactNode; children: ReactNode}) {
  return (
    <div className="flex flex-col gap-6">
      <span className="text-xs font-medium text-muted">{label}</span>
      {children}
    </div>
  );
}

function EffectEditor({
  effect,
  def,
  position,
  count,
  constants,
  objects,
  disabled,
  onChange,
  onPickSibling,
}: {
  effect: MotionEffect;
  def: EffectDef | null;
  position: number;
  count: number;
  constants: MotionConstants;
  objects: string[];
  disabled: boolean;
  onChange: () => void;
  onPickSibling: (effect: EffectDef) => void;
}) {
  const engine = useEngine();
  const {trans} = useTrans();
  const previewing = useMotionPreviewing();
  const [duration, setDuration] = useState(SECONDS(effect.duration));
  const F = constants.format;
  const set = (field: string, value: unknown) => void engine.client.host('motionSet', null, field, value).catch(() => {});
  const instant = def?.preset === 'ENTRANCE_APPEAR' || def?.preset === 'EXIT_DISAPPEAR';
  const noRepeat = instant || def?.preset === 'EMPHASIS_TRANSPARENCY';
  const options = (def?.options ?? []).filter(option => F[option.value] !== undefined);
  const subtype = options.find(option => F[option.value] === effect.subtype)?.value ?? null;
  const siblings = def?.family ? (FAMILIES[def.family] ?? []).map(preset => EFFECTS.find(item => item.group === def.group && item.preset === preset)).filter((item): item is EffectDef => !!item && F[item.preset] !== undefined) : [];
  const repeat = [
    {value: 1000, label: message('None')},
    {value: 2000, label: message('2 times')},
    {value: 3000, label: message('3 times')},
    {value: 4000, label: message('4 times')},
    {value: 5000, label: message('5 times')},
    {value: 10000, label: message('10 times')},
    {value: F.untilNextClick, label: message('Until next click')},
    {value: F.untilNextSlide, label: message('Until end of slide')},
  ].filter(item => item.value !== undefined);

  useEffect(() => setDuration(SECONDS(effect.duration)), [effect.duration]);

  return (
    <div className="flex flex-col gap-14 border-t border-divider px-12 pb-12 pt-12" data-motion-editor>
      <button
        type="button"
        disabled={disabled}
        className="mfx-trigger docs-press flex items-center gap-10 rounded-lg bg-alt p-6 pr-10 text-left outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-primary/40"
        onMouseDown={event => event.preventDefault()}
        onClick={onChange}
        data-motion-change
      >
        {def && <EffectPreview effect={def} playing={false} className="w-[56px] flex-shrink-0 rounded-md bg-paper" />}
        <span className="min-w-0 flex-auto">
          <span className="block truncate text-[13px] font-semibold text-main">{def ? <Trans {...def.label} /> : <Trans message="Animation" />}</span>
          <span className="block text-xs text-muted">
            <Trans message="Change effect" />
          </span>
        </span>
        <SwapIcon size="sm" className="text-muted" />
      </button>

      {siblings.length > 1 && (
        <OptionChips options={siblings.map(item => ({value: item.preset, label: item.label}))} value={def?.preset ?? null} disabled={disabled} onPick={preset => onPickSibling(siblings.find(item => item.preset === preset)!)} />
      )}

      {options.length > 1 && (
        <Field label={<Trans message="Effect options" />}>
          <OptionChips options={options.map(option => ({value: option.value, label: option.label}))} value={subtype} disabled={disabled} onPick={value => set('subtype', F[value])} />
        </Field>
      )}

      {def?.color && (
        <Field label={<Trans message="Color" />}>
          <ColorPicker
            value={effect.color}
            onChange={hex => {
              const group = GROUPS.find(item => item.key === def.group)!;
              void engine.client.host('motionAdd', {presetClass: F[group.presetClass], preset: F[def.preset], subtype: effect.subtype ?? 0, color: hex, replace: true, preview: false}).catch(() => {});
            }}
          />
        </Field>
      )}

      <Field label={<Trans message="Start" />}>
        <SegmentedControl<number>
          size="sm"
          fullWidth
          disabled={disabled}
          aria-label={trans(message('Start'))}
          value={effect.start}
          onChange={value => set('start', value)}
          options={[
            {value: F.NODE_TYPE_CLICKEFFECT, label: <Trans message="On click" />},
            {value: F.NODE_TYPE_WITHEFFECT, label: <Trans message="With previous" />},
            {value: F.NODE_TYPE_AFTEREFFECT, label: <Trans message="After previous" />},
          ]}
        />
      </Field>

      {!instant && (
        <Field label={<Trans message="Duration" />}>
          <Slider aria-label={trans(message('Duration'))} value={Math.min(duration, DURATION_MAX)} min={0.1} max={DURATION_MAX} step={0.1} size="xs" disabled={disabled} showValue formatValue={value => `${value.toFixed(1)} s`} onChange={setDuration} onChangeEnd={value => set('duration', Math.round(value * 1000))} />
        </Field>
      )}

      <div className="grid grid-cols-2 gap-10">
        <Field label={<Trans message="Delay" />}>
          <NumberField ariaLabel={trans(message('Delay'))} value={SECONDS(effect.delay)} suffix=" s" min={0} max={600} step={0.25} decimals={2} size="sm" disabled={disabled} onChange={value => set('delay', Math.round(value * 1000))} />
        </Field>
        <Field label={<Trans message="Repeat" />}>
          <Select size="sm" aria-label={trans(message('Repeat'))} disabled={disabled || noRepeat} selectedValue={effect.repeat ?? 1000} onSelectionChange={value => set('repeat', Number(value))}>
            {repeat.map(item => (
              <Option key={item.value} value={item.value}>
                <Trans {...item.label} />
              </Option>
            ))}
          </Select>
        </Field>
      </div>

      <Field label={<Trans message="Trigger" />}>
        <Select size="sm" aria-label={trans(message('Trigger'))} disabled={disabled} selectedValue={effect.trigger ?? ''} onSelectionChange={value => set('trigger', value ? String(value) : null)}>
          <Option value="">
            <Trans message="On click sequence" />
          </Option>
          {objects.map(name => (
            <Option key={name} value={name} textLabel={name}>
              <Trans message="On click of :name" values={{name}} />
            </Option>
          ))}
        </Select>
      </Field>

      <Checkbox size="sm" checked={effect.rewind} disabled={disabled} onChange={event => set('rewind', event.target.checked)}>
        <Trans message="Rewind when done playing" />
      </Checkbox>

      <div className="flex items-center gap-6">
        <Button variant="outline" size="sm" className="gap-6" onClick={() => void engine.client.host('motionPreview', [effect.id]).catch(() => {})} data-motion-preview>
          {previewing ? <StopIcon size="xs" /> : <PlayIcon size="xs" />}
          {previewing ? <Trans message="Stop" /> : <Trans message="Preview" />}
        </Button>
        <span className="flex-auto" />
        <Tooltip label={<Trans message="Move earlier" />}>
          <IconButton size="sm" aria-label={trans(message('Move earlier'))} disabled={disabled || position === 0} onClick={() => void engine.client.host('motionMove', effect.id, -1).catch(() => {})}>
            <ArrowLeftIcon className="rotate-90" />
          </IconButton>
        </Tooltip>
        <Tooltip label={<Trans message="Move later" />}>
          <IconButton size="sm" aria-label={trans(message('Move later'))} disabled={disabled || position >= count - 1} onClick={() => void engine.client.host('motionMove', effect.id, 1).catch(() => {})}>
            <ArrowLeftIcon className="-rotate-90" />
          </IconButton>
        </Tooltip>
        <Tooltip label={<Trans message="Remove animation" />}>
          <IconButton size="sm" aria-label={trans(message('Remove animation'))} disabled={disabled} onClick={() => void engine.client.host('motionRemove', [effect.id]).catch(() => {})} data-motion-remove>
            <DeleteIcon />
          </IconButton>
        </Tooltip>
      </div>
    </div>
  );
}

const EffectTile = memo(function EffectTile({effect, active, compact, onPick}: {effect: EffectDef; active: boolean; compact: boolean; onPick: (effect: EffectDef) => void}) {
  return (
    <button
      type="button"
      data-effect={effect.preset}
      aria-pressed={active}
      className="mfx-trigger docs-press group flex min-w-0 flex-col gap-4 text-left outline-none"
      onMouseDown={event => event.preventDefault()}
      onClick={() => onPick(effect)}
    >
      <span
        className={clsx(
          'block overflow-hidden rounded-lg bg-alt transition-shadow duration-150',
          active ? 'ring-2 ring-primary ring-offset-2 ring-offset-paper' : 'group-hover:ring-2 group-hover:ring-divider group-focus-visible:ring-2 group-focus-visible:ring-primary/40',
        )}
      >
        <EffectPreview effect={effect} playing={false} className={compact ? 'scale-[0.92]' : undefined} />
      </span>
      <span className="truncate px-2 text-xs text-main">
        <Trans {...effect.label} />
      </span>
    </button>
  );
});

function EffectPicker({constants, picker, current, onPick, onClose}: {constants: MotionConstants; picker: Picker; current: MotionEffect | null; onPick: (effect: EffectDef) => void; onClose: () => void}) {
  const {trans} = useTrans();
  const [group, setGroup] = useState<EffectGroup>(current ? (groupOfClass(constants, current.presetClass) ?? picker.group) : picker.group);
  const [complete, setComplete] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const available = useMemo(() => EFFECTS.filter(effect => effect.group === group && constants.format[effect.preset] !== undefined), [group, constants]);
  const featured = available.filter(effect => effect.featured);
  const rest = available.filter(effect => !effect.featured);
  const currentDef = current ? effectFor(constants, current) : null;
  const isActive = (effect: EffectDef) => currentDef?.preset === effect.preset && currentDef.group === effect.group;

  useEffect(() => {
    const frame = requestAnimationFrame(() => setComplete(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    scroller.current?.scrollTo({top: 0});
  }, [group]);

  return (
    <div className="flex h-full flex-col" data-motion-picker={group}>
      <div className="flex flex-shrink-0 items-center gap-6 px-12 pb-10">
        <IconButton size="sm" aria-label={trans(message('Back'))} onClick={onClose}>
          <ArrowLeftIcon />
        </IconButton>
        <span className="text-sm font-semibold text-main">{picker.mode === 'replace' ? <Trans message="Change effect" /> : <Trans message="Add animation" />}</span>
      </div>
      <div className="flex-shrink-0 px-16 pb-8">
        <PillTabs<EffectGroup> size="sm" fullWidth aria-label={trans(message('Effect type'))} value={group} onChange={setGroup} items={GROUPS.map(item => ({key: item.key, label: <Trans {...item.tab} />}))} />
      </div>
      <div ref={scroller} className="docs-scrollbar min-h-0 flex-auto overflow-y-auto px-16 pb-16 pt-6">
        <div className="grid grid-cols-3 gap-8">
          {featured.map(effect => (
            <EffectTile key={effect.preset} effect={effect} active={isActive(effect)} compact={false} onPick={onPick} />
          ))}
        </div>
        {complete &&
          LEVEL_ORDER.map(level => {
            const items = rest.filter(effect => effect.level === level);
            if (!items.length) return null;
            return (
              <section key={level} className="mt-16 flex flex-col gap-8 [content-visibility:auto] [contain-intrinsic-size:auto_320px]">
                <SectionTitle>
                  <Trans {...LEVELS[level]} />
                </SectionTitle>
                <div className="grid grid-cols-3 gap-8">
                  {items.map(effect => (
                    <EffectTile key={effect.preset} effect={effect} active={isActive(effect)} compact onPick={onPick} />
                  ))}
                </div>
              </section>
            );
          })}
      </div>
    </div>
  );
}
