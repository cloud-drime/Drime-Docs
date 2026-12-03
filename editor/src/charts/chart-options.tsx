import {ReactNode, useEffect, useState} from 'react';
import clsx from 'clsx';
import {AnimatePresence, m} from 'framer-motion';
import {CategoryIcon, ChevronDownIcon, ChevronRightIcon, GraphIcon, LockIcon, UnlockIcon} from '@drime-docs/icons';
import {message, type MessageDescriptor, Trans, useTrans} from '../i18n';
import {Checkbox, Option, type PrimitiveValue, Select, SIDE_BUBBLE_TRANSITION, Switch, Tooltip} from '../ui';
import {useEngine, useEngineValue} from '../engine/engine-context';
import {NumberField} from '../shell/number-field';
import {MM_PER_CM} from '../media/wire';
import {CHART, COMBO_CHART_TYPES} from './chart-types';

export interface ChartAxisState {
  show: boolean;
  title: number;
  grid: number;
  type: number;
}

export interface ChartOptions {
  legend: number;
  title: number;
  labels: number;
  showSeriesName: boolean;
  showCategoryName: boolean;
  showValue: boolean;
  separator: string;
  line: boolean | null;
  smooth: boolean | null;
  markers: boolean | null;
  horizontal: ChartAxisState[];
  vertical: ChartAxisState[];
  trendline: number | null;
  forecast: number;
  errorBars: number | null;
  table: boolean | null;
  style: number;
  view3d: {rotX: number; rotY: number; rightAngle: boolean; perspective: number; depth: number; height: number | null} | null;
}

export interface ChartSize {
  width: number;
  height: number;
  lockAspect: boolean;
}

export interface ChartOptionsActions {
  display(what: string, ...args: unknown[]): void;
  settings(changes: Record<string, unknown>): void;
  view3d(changes: Record<string, unknown>): void;
  style(name: number): void;
  axisSettings(): void;
  seriesTypes?(): void;
}

const LEGEND = {none: 0, left: 1, top: 2, right: 3, bottom: 4, leftOverlay: 5, rightOverlay: 6};
const LABELS = {none: 0, bottom: 1, bestFit: 2, center: 3, insideBase: 4, insideEnd: 5, left: 6, outsideEnd: 7, right: 8, top: 9};
const GRID = {none: 0, major: 1, minor: 2, both: 3};
const STACKED_BARS: number[] = [CHART.columnStacked, CHART.columnPercent, CHART.barStacked, CHART.barPercent];

const LEGEND_OPTIONS: {value: number; label: MessageDescriptor}[] = [
  {value: LEGEND.none, label: message('None')},
  {value: LEGEND.bottom, label: message('Bottom')},
  {value: LEGEND.top, label: message('Top')},
  {value: LEGEND.right, label: message('Right')},
  {value: LEGEND.left, label: message('Left')},
  {value: LEGEND.leftOverlay, label: message('Left overlay')},
  {value: LEGEND.rightOverlay, label: message('Right overlay')},
];

const LABEL_NAMES: Record<number, MessageDescriptor> = {
  [LABELS.none]: message('None'),
  [LABELS.center]: message('Center'),
  [LABELS.insideBase]: message('Inside base'),
  [LABELS.insideEnd]: message('Inside end'),
  [LABELS.outsideEnd]: message('Outside end'),
  [LABELS.bestFit]: message('Best fit'),
  [LABELS.top]: message('Above'),
  [LABELS.bottom]: message('Below'),
  [LABELS.left]: message('Left'),
  [LABELS.right]: message('Right'),
};

function labelPositions(kind: string, type: number) {
  const stacked = STACKED_BARS.includes(type);
  if (kind === 'round') return [LABELS.none, LABELS.center, LABELS.bestFit, LABELS.insideEnd, LABELS.outsideEnd];
  if (kind === 'bar') return stacked ? [LABELS.none, LABELS.center, LABELS.insideBase, LABELS.insideEnd] : [LABELS.none, LABELS.center, LABELS.insideBase, LABELS.insideEnd, LABELS.outsideEnd];
  if (kind === 'line' || kind === 'scatter' || kind === 'stock') return [LABELS.none, LABELS.center, LABELS.left, LABELS.right, LABELS.top, LABELS.bottom];
  return [LABELS.none, LABELS.center];
}

const TRENDLINES: {key: string; label: MessageDescriptor; args: unknown[]; type?: number}[] = [
  {key: 'none', label: message('None'), args: [false, false, 0, 0]},
  {key: 'linear', label: message('Linear'), args: [true, 1, 0, 0], type: 1},
  {key: 'exponential', label: message('Exponential'), args: [true, 0, 0, 0], type: 0},
  {key: 'forecast', label: message('Linear forecast'), args: [true, 1, 2, 0]},
  {key: 'average', label: message('Moving average'), args: [true, 3, 0, 0], type: 3},
  {key: 'logarithmic', label: message('Logarithmic'), args: [true, 2, 0, 0], type: 2},
  {key: 'polynomial', label: message('Polynomial'), args: [true, 4, 0, 0], type: 4},
  {key: 'power', label: message('Power'), args: [true, 5, 0, 0], type: 5},
];

const ERROR_BARS: {key: string; label: MessageDescriptor; args: unknown[]; type?: number}[] = [
  {key: 'none', label: message('None'), args: [false]},
  {key: 'error', label: message('Standard error'), args: [true, 4], type: 4},
  {key: 'percent', label: message('Percentage'), args: [true, 2], type: 2},
  {key: 'deviation', label: message('Standard deviation'), args: [true, 3], type: 3},
  {key: 'fixed', label: message('Fixed value'), args: [true, 1], type: 1},
];

function trendlineKey(options: ChartOptions) {
  if (options.trendline === null || options.trendline === undefined) return 'none';
  if (options.trendline === 1 && options.forecast > 0) return 'forecast';
  return TRENDLINES.find(item => item.type === options.trendline)?.key ?? 'none';
}

function errorBarsKey(options: ChartOptions) {
  if (options.errorBars === null || options.errorBars === undefined) return 'none';
  return ERROR_BARS.find(item => item.type === options.errorBars)?.key ?? 'custom';
}

function withCurrent(list: {key: string; label: MessageDescriptor}[], current: string) {
  const options = list.map(item => ({value: item.key, label: item.label}));
  return options.some(option => option.value === current) ? options : [...options, {value: current, label: message('Custom')}];
}

const DATA_TABLE: {key: string; label: MessageDescriptor; args: unknown[]}[] = [
  {key: 'none', label: message('None'), args: [false, false]},
  {key: 'table', label: message('Show'), args: [true, false]},
  {key: 'keys', label: message('Show with legend keys'), args: [true, true]},
];

export function OptionGroup({title, children}: {title: ReactNode; children: ReactNode}) {
  return (
    <section className="flex flex-col gap-10">
      <h3 className="text-sm font-semibold text-main">{title}</h3>
      {children}
    </section>
  );
}

export function ChartActionRow({icon, children, onClick, ...data}: {icon: ReactNode; children: ReactNode; onClick: () => void; [key: `data-${string}`]: string}) {
  return (
    <button
      type="button"
      className="docs-press flex h-42 w-full items-center gap-10 rounded-xl bg-alt px-12 text-left text-sm text-main outline-none transition-colors duration-150 hover:bg-black/[0.07] focus-visible:ring-2 focus-visible:ring-primary/40 disabled:pointer-events-none disabled:opacity-40 dark:bg-white/[0.06] dark:hover:bg-white/[0.1]"
      onClick={onClick}
      {...data}
    >
      <span className="text-primary">{icon}</span>
      <span className="min-w-0 flex-auto truncate">{children}</span>
      <ChevronRightIcon size="sm" className="text-muted" />
    </button>
  );
}

export function Field({label, children}: {label: ReactNode; children: ReactNode}) {
  return (
    <div className="flex min-h-34 items-center justify-between gap-8 text-sm">
      <span className="min-w-0 truncate">{label}</span>
      <div className="flex flex-shrink-0 items-center gap-4">{children}</div>
    </div>
  );
}

function Choice<T extends string | number>({label, value, options, disabled, onChange}: {label: MessageDescriptor; value: T; options: {value: T; label: MessageDescriptor}[]; disabled?: boolean; onChange: (value: T) => void}) {
  const {trans} = useTrans();
  return (
    <Select
      className="w-full"
      label={<Trans {...label} />}
      disabled={disabled}
      selectedValue={value}
      onSelectionChange={(next: PrimitiveValue) => {
        const found = options.find(option => String(option.value) === String(next));
        if (found) onChange(found.value);
      }}
    >
      {options.map(option => (
        <Option key={String(option.value)} value={option.value}>
          {trans(option.label)}
        </Option>
      ))}
    </Select>
  );
}

function hasGrid(value: number | undefined, kind: 'major' | 'minor') {
  return kind === 'major' ? value === GRID.major || value === GRID.both : value === GRID.minor || value === GRID.both;
}

function ChartStyles({type, current, locked, event, onPick}: {type: number; current: number; locked: boolean; event: string; onPick: (name: number) => void}) {
  const engine = useEngine();
  const {trans} = useTrans();
  const [styles, setStyles] = useState<{name: number; image: string}[]>([]);
  const update = useEngineValue(event, args => args[0] as {name: number; image: string}[] | undefined, undefined);
  useEffect(() => {
    if (COMBO_CHART_TYPES.includes(type)) return;
    let cancelled = false;
    void engine.client.host<{name: number; image: string}[]>('chartsStylePreviews', type).then(list => {
      if (cancelled) return;
      setStyles(list ?? []);
      void engine.client.host('chartsGenerateStylePreviews', type, (list ?? []).map(item => item.name));
    });
    return () => {
      cancelled = true;
    };
  }, [engine, type]);
  useEffect(() => {
    if (!update?.length) return;
    setStyles(list => list.map(style => update.find(item => item.name === style.name) ?? style));
  }, [update]);
  if (!styles.length) return null;
  return (
    <div className="flex flex-wrap gap-4" data-chart-styles="">
      {styles.map(style => (
        <Tooltip key={style.name} label={trans(message('Style :n', {values: {n: String(style.name)}}))} placement="bottom">
          <button
            type="button"
            disabled={locked}
            aria-label={trans(message('Style :n', {values: {n: String(style.name)}}))}
            className={clsx('docs-press flex h-56 w-56 items-center justify-center rounded-lg border outline-none', style.name === current ? 'border-primary ring-1 ring-primary' : 'border-divider hover:bg-hover')}
            onClick={() => onPick(style.name)}
          >
            {style.image ? <img src={style.image} alt="" className="h-full w-full object-contain" draggable={false} /> : null}
          </button>
        </Tooltip>
      ))}
    </div>
  );
}

export function ChartSizeGroup({size, onChange}: {size: ChartSize; onChange: (changes: Partial<ChartSize>) => void}) {
  const {trans} = useTrans();
  const ratio = size.width / (size.height || 1);
  return (
    <OptionGroup title={<Trans message="Size" />}>
      <div className="flex items-end gap-6">
        <NumberField
          label={<Trans message="Width" />}
          value={size.width / MM_PER_CM}
          suffix="cm"
          min={0.1}
          max={200}
          step={0.1}
          decimals={2}
          className="w-[96px]"
          onChange={cm => onChange({width: cm * MM_PER_CM, height: size.lockAspect ? (cm * MM_PER_CM) / ratio : size.height})}
        />
        <NumberField
          label={<Trans message="Height" />}
          value={size.height / MM_PER_CM}
          suffix="cm"
          min={0.1}
          max={200}
          step={0.1}
          decimals={2}
          className="w-[96px]"
          onChange={cm => onChange({height: cm * MM_PER_CM, width: size.lockAspect ? cm * MM_PER_CM * ratio : size.width})}
        />
        <Tooltip label={<Trans message="Constant proportions" />} placement="bottom">
          <button
            type="button"
            aria-label={trans(message('Constant proportions'))}
            aria-pressed={size.lockAspect}
            className={clsx('docs-press flex h-42 w-34 items-center justify-center rounded-lg outline-none', size.lockAspect ? 'bg-selected' : 'hover:bg-hover')}
            onClick={() => onChange({lockAspect: !size.lockAspect})}
          >
            {size.lockAspect ? <LockIcon size="sm" /> : <UnlockIcon size="sm" />}
          </button>
        </Tooltip>
      </div>
    </OptionGroup>
  );
}

interface ChartMoreOptionsProps {
  kind: string;
  type: number;
  locked: boolean;
  options: ChartOptions;
  actions: ChartOptionsActions;
  stylesEvent: string;
  children?: ReactNode;
}

export function ChartMoreOptions({kind, type, locked, options: o, actions, stylesEvent, children}: ChartMoreOptionsProps) {
  const {trans} = useTrans();
  const [open, setOpen] = useState(false);
  const {display, settings, view3d} = actions;
  const round = kind === 'round';
  const lines = kind === 'line' || kind === 'scatter';
  const valueAxis = o.vertical[0];
  const categoryAxis = o.horizontal[0];
  const gridlines = {
    horMajor: hasGrid(valueAxis?.grid, 'major'),
    verMajor: hasGrid(categoryAxis?.grid, 'major'),
    horMinor: hasGrid(valueAxis?.grid, 'minor'),
    verMinor: hasGrid(categoryAxis?.grid, 'minor'),
  };
  const setGrid = (key: keyof typeof gridlines, on: boolean) => {
    const next = {...gridlines, [key]: on};
    display('gridlines', next.horMajor, next.verMajor, next.horMinor, next.verMinor);
  };
  const axes = {category: !!categoryAxis?.show, value: !!valueAxis?.show};
  return (
    <div className="flex flex-col gap-16">
      <button
        type="button"
        aria-expanded={open}
        className="docs-press -mx-8 flex h-36 items-center justify-between rounded-lg px-8 text-sm font-semibold text-main outline-none transition-colors duration-150 hover:bg-alt focus-visible:bg-alt dark:hover:bg-white/[0.06]"
        onClick={() => setOpen(value => !value)}
      >
        <Trans message="More options" />
        <ChevronDownIcon size="sm" className={clsx('text-muted transition-transform duration-200', !open && '-rotate-90')} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <m.div key="more" initial={{height: 0, opacity: 0}} animate={{height: 'auto', opacity: 1}} exit={{height: 0, opacity: 0}} transition={SIDE_BUBBLE_TRANSITION} className="-mx-4 overflow-hidden px-4">
            <fieldset disabled={locked} className="flex flex-col gap-20 pb-4" data-chart-more="">
              {actions.seriesTypes && COMBO_CHART_TYPES.includes(type) && (
                <ChartActionRow icon={<CategoryIcon size="sm" />} data-chart-series-types-open="" onClick={actions.seriesTypes}>
                  <Trans message="Series chart types" />
                </ChartActionRow>
              )}
              <OptionGroup title={<Trans message="Legend and labels" />}>
                <Choice label={message('Legend position')} value={o.legend} options={LEGEND_OPTIONS} onChange={value => display('legend', value !== LEGEND.none, value)} />
                <Choice
                  label={message('Data labels')}
                  value={o.labels}
                  options={labelPositions(kind, type).map(value => ({value, label: LABEL_NAMES[value]}))}
                  onChange={value => display('labels', value !== LABELS.none, value)}
                />
                {o.labels !== LABELS.none && (
                  <div className="flex flex-col gap-6">
                    <Checkbox checked={o.showSeriesName} onChange={event => settings({showSeriesName: event.target.checked})}>
                      <Trans message="Series name" />
                    </Checkbox>
                    <Checkbox checked={o.showCategoryName} onChange={event => settings({showCategoryName: event.target.checked})}>
                      <Trans message="Category name" />
                    </Checkbox>
                    <Checkbox checked={o.showValue} onChange={event => settings({showValue: event.target.checked})}>
                      <Trans message="Value" />
                    </Checkbox>
                  </div>
                )}
              </OptionGroup>
              {lines && o.line !== null && (
                <OptionGroup title={<Trans message="Lines" />}>
                  <Choice
                    label={message('Line')}
                    value={!o.line ? 'none' : o.smooth ? 'smooth' : 'straight'}
                    options={[
                      {value: 'none', label: message('None')},
                      {value: 'straight', label: message('Straight')},
                      {value: 'smooth', label: message('Smooth')},
                    ]}
                    onChange={value => settings({line: value !== 'none', smooth: value === 'smooth'})}
                  />
                  <Checkbox checked={!!o.markers} onChange={event => settings({markers: event.target.checked})}>
                    <Trans message="Markers" />
                  </Checkbox>
                </OptionGroup>
              )}
              {!round && (
                <OptionGroup title={<Trans message="Axes and gridlines" />}>
                  <div className="flex flex-col gap-6">
                    <Checkbox checked={axes.category} onChange={event => display('axes', event.target.checked, false, axes.value, false, false)}>
                      <Trans message="Horizontal axis" />
                    </Checkbox>
                    <Checkbox checked={axes.value} onChange={event => display('axes', axes.category, false, event.target.checked, false, false)}>
                      <Trans message="Vertical axis" />
                    </Checkbox>
                    <Checkbox checked={!!categoryAxis && categoryAxis.title !== 0} onChange={event => display('axisTitles', event.target.checked, false, !!valueAxis && valueAxis.title !== 0, false, false)}>
                      <Trans message="Horizontal axis title" />
                    </Checkbox>
                    <Checkbox checked={!!valueAxis && valueAxis.title !== 0} onChange={event => display('axisTitles', !!categoryAxis && categoryAxis.title !== 0, false, event.target.checked, false, false)}>
                      <Trans message="Vertical axis title" />
                    </Checkbox>
                    <Checkbox checked={gridlines.horMajor} onChange={event => setGrid('horMajor', event.target.checked)}>
                      <Trans message="Horizontal gridlines" />
                    </Checkbox>
                    <Checkbox checked={gridlines.horMinor} onChange={event => setGrid('horMinor', event.target.checked)}>
                      <Trans message="Minor horizontal gridlines" />
                    </Checkbox>
                    <Checkbox checked={gridlines.verMajor} onChange={event => setGrid('verMajor', event.target.checked)}>
                      <Trans message="Vertical gridlines" />
                    </Checkbox>
                    <Checkbox checked={gridlines.verMinor} onChange={event => setGrid('verMinor', event.target.checked)}>
                      <Trans message="Minor vertical gridlines" />
                    </Checkbox>
                  </div>
                  <ChartActionRow icon={<GraphIcon size="sm" />} data-chart-axis-settings="" onClick={actions.axisSettings}>
                    <Trans message="Axis settings" />
                  </ChartActionRow>
                </OptionGroup>
              )}
              {!round && (
                <OptionGroup title={<Trans message="Analysis" />}>
                  <Choice label={message('Data table')} value={o.table ? 'table' : 'none'} options={DATA_TABLE.map(item => ({value: item.key, label: item.label}))} onChange={key => display('table', ...(DATA_TABLE.find(item => item.key === key)?.args ?? []))} />
                  <Choice
                    label={message('Error bars')}
                    value={errorBarsKey(o)}
                    options={withCurrent(ERROR_BARS, errorBarsKey(o))}
                    onChange={key => {
                      const found = ERROR_BARS.find(item => item.key === key);
                      if (found) display('errorBars', ...found.args);
                    }}
                  />
                  <Choice
                    label={message('Trendline')}
                    value={trendlineKey(o)}
                    options={withCurrent(TRENDLINES, trendlineKey(o))}
                    onChange={key => {
                      const found = TRENDLINES.find(item => item.key === key);
                      if (found) display('trendlines', ...found.args);
                    }}
                  />
                  {(kind === 'line' || kind === 'stock') && (
                    <Field label={<Trans message="Up/down bars" />}>
                      <Switch aria-label={trans(message('Up/down bars'))} onChange={event => display('upDownBars', event.target.checked)} />
                    </Field>
                  )}
                </OptionGroup>
              )}
              {!COMBO_CHART_TYPES.includes(type) && (
                <OptionGroup title={<Trans message="Chart styles" />}>
                  <ChartStyles type={type} current={o.style} locked={locked} event={stylesEvent} onPick={actions.style} />
                </OptionGroup>
              )}
              {o.view3d && (
                <OptionGroup title={<Trans message="3D rotation" />}>
                  <Field label={<Trans message="X rotation" />}>
                    <NumberField value={o.view3d.rotX} suffix="°" min={0} max={359.9} step={10} decimals={1} className="w-[96px]" onChange={rotX => view3d({rotX})} />
                  </Field>
                  <Field label={<Trans message="Y rotation" />}>
                    <NumberField value={o.view3d.rotY} suffix="°" min={-90} max={90} step={10} decimals={1} className="w-[96px]" onChange={rotY => view3d({rotY})} />
                  </Field>
                  <Field label={<Trans message="Perspective" />}>
                    <NumberField value={o.view3d.perspective} suffix="°" min={0.1} max={100} step={5} decimals={1} disabled={o.view3d.rightAngle} className="w-[96px]" onChange={perspective => view3d({perspective})} />
                  </Field>
                  <Checkbox checked={o.view3d.rightAngle} onChange={event => view3d({rightAngle: event.target.checked})}>
                    <Trans message="Right-angle axes" />
                  </Checkbox>
                  <Checkbox checked={o.view3d.height === null} onChange={event => view3d({height: event.target.checked ? null : 100})}>
                    <Trans message="Autoscale" />
                  </Checkbox>
                  <Field label={<Trans message="Depth (% of base)" />}>
                    <NumberField value={o.view3d.depth} suffix="%" min={20} max={2000} step={10} className="w-[96px]" onChange={depth => view3d({depth})} />
                  </Field>
                  {o.view3d.height !== null && (
                    <Field label={<Trans message="Height (% of base)" />}>
                      <NumberField value={o.view3d.height} suffix="%" min={5} max={500} step={10} className="w-[96px]" onChange={height => view3d({height})} />
                    </Field>
                  )}
                </OptionGroup>
              )}
              {children}
            </fieldset>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
