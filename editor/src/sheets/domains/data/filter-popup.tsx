import {ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import clsx from 'clsx';
import {ChevronDownIcon, SortAscendingIcon, SortDescendingIcon} from '@drime-docs/icons';
import {message, type MessageDescriptor, Trans, useTrans} from '../../../i18n';
import {Button, Checkbox, Option, PopoverSurface, type PrimitiveValue, Radio, RadioGroup, SearchField, Select, TextField, useScrollFade} from '../../../ui';
import {useEngine} from '../../../engine/engine-context';
import {OptionRow} from '../../../shell/menus/option-row';
import {dateGrouping} from './date-tree';
import {type Condition, DATE_OPS, NUMBER_OPS, OP, TEXT_OPS, TYPES} from './filter-conditions';
import {dateSearchText, FilterDateTree} from './filter-date-tree';
import {initialPivotFilter, type PivotFilterKind, pivotFilterCall, pivotFilterKind, pivotFilterReady, type PivotInfo, PivotLabelFilter, PivotValueFilter} from './pivot-filter';

interface FilterValue {
  text: string;
  visible: boolean;
  repeats: number;
  date?: number[];
}

export interface FilterSnapshot {
  cellId: string;
  origin: {x: number; y: number};
  rect: {x: number; y: number; width: number; height: number} | null;
  isText: boolean;
  isDate: boolean;
  isPivot: boolean;
  timeFormat: boolean;
  sortState: number | null;
  colorsFill: (string | null)[];
  colorsFont: (string | null)[];
  columnName: string;
  type: number;
  values: FilterValue[];
  custom?: {and: boolean; conditions: Condition[]};
  top10?: {top: boolean; percent: boolean; value: number};
  dynamic?: number;
  color?: {fill: boolean; color: string | null};
  pivot?: PivotInfo;
}

type FilterMode = 'values' | 'condition' | PivotFilterKind;

const SORT = {asc: 1, desc: 2};

const NUMBER_DYNAMIC: [number, MessageDescriptor][] = [
  [1, message('Above average')],
  [2, message('Below average')],
];

const DATE_DYNAMIC: [number, MessageDescriptor][] = [
  [32, message('Today')],
  [33, message('Tomorrow')],
  [35, message('Yesterday')],
  [30, message('This week')],
  [21, message('Next week')],
  [5, message('Last week')],
  [28, message('This month')],
  [19, message('Next month')],
  [3, message('Last month')],
  [29, message('This quarter')],
  [20, message('Next quarter')],
  [4, message('Last quarter')],
  [31, message('This year')],
  [22, message('Next year')],
  [6, message('Last year')],
  [34, message('Year to date')],
  [24, message('Quarter 1')],
  [25, message('Quarter 2')],
  [26, message('Quarter 3')],
  [27, message('Quarter 4')],
  [7, message('January')],
  [11, message('February')],
  [12, message('March')],
  [13, message('April')],
  [14, message('May')],
  [15, message('June')],
  [16, message('July')],
  [17, message('August')],
  [18, message('September')],
  [8, message('October')],
  [9, message('November')],
  [10, message('December')],
];

type ConditionKey = string;

function initialCondition(snapshot: FilterSnapshot): ConditionKey {
  if (snapshot.type === TYPES.top10) return 'top10';
  if (snapshot.type === TYPES.dynamic && snapshot.dynamic) return `dyn:${snapshot.dynamic}`;
  if (snapshot.type === TYPES.custom && snapshot.custom) {
    const [first, second] = snapshot.custom.conditions;
    if (!first) return 'none';
    if (!second) return `op:${first.operator}`;
    if (snapshot.custom.and && first.operator === OP.greaterOrEqual && second.operator === OP.lessOrEqual) return 'between';
    return 'custom';
  }
  return 'none';
}

function initialMode(snapshot: FilterSnapshot): FilterMode {
  const pivot = snapshot.isPivot ? snapshot.pivot : undefined;
  if (pivot?.pageFilter) return 'values';
  const kind = pivot ? pivotFilterKind(snapshot) : null;
  if (kind === 'value' || (kind === 'label' && snapshot.isText)) return kind;
  if (pivot && !snapshot.isDate) return 'values';
  return initialCondition(snapshot) === 'none' ? 'values' : 'condition';
}

function Section({title, open, onToggle, children}: {title: ReactNode; open: boolean; onToggle: () => void; children: ReactNode}) {
  return (
    <div className="flex flex-col">
      <button type="button" className="flex h-36 items-center gap-8 rounded-lg px-10 text-left text-sm font-medium text-main hover:bg-hover" onClick={onToggle}>
        <span className="min-w-0 flex-auto">{title}</span>
        <ChevronDownIcon size="xs" className={clsx('text-muted transition-transform', open && 'rotate-180')} />
      </button>
      {open && <div className="flex flex-col gap-8 px-10 pb-8 pt-4">{children}</div>}
    </div>
  );
}

function ColorRow({colors, fill, active, onPick}: {colors: (string | null)[]; fill: boolean; active?: string | null | false; onPick: (index: number) => void}) {
  const {trans} = useTrans();
  return (
    <div className="flex flex-wrap gap-6">
      {colors.map((color, index) => (
        <button
          key={index}
          type="button"
          aria-label={color ?? trans(fill ? message('No fill') : message('Automatic'))}
          className={clsx('h-22 w-22 rounded-[6px] border border-divider outline-none ring-offset-1 hover:ring-2 hover:ring-primary/40', active !== false && active === color && 'ring-2 ring-primary')}
          style={{background: color ?? (fill ? 'transparent' : 'currentColor')}}
          onClick={() => onPick(index)}
        />
      ))}
    </div>
  );
}

export function FilterPopup({snapshot, onClose}: {snapshot: FilterSnapshot; onClose: (applied?: boolean) => void}) {
  const engine = useEngine();
  const {trans} = useTrans();
  const ref = useRef<HTMLDivElement>(null);
  const fade = useScrollFade<HTMLDivElement>();
  const [position, setPosition] = useState<{left: number; top: number} | null>(null);
  const [search, setSearch] = useState('');
  const [checked, setChecked] = useState(() => snapshot.values.map(value => value.visible));
  const [addToCurrent, setAddToCurrent] = useState(false);
  const [condition, setCondition] = useState<ConditionKey>(() => initialCondition(snapshot));
  const [mode, setMode] = useState<FilterMode>(() => initialMode(snapshot));
  const [first, setFirst] = useState<Condition>(() => snapshot.custom?.conditions[0] ?? {operator: OP.equals, value: ''});
  const [second, setSecond] = useState<Condition>(() => snapshot.custom?.conditions[1] ?? {operator: 0, value: ''});
  const [and, setAnd] = useState(snapshot.custom?.and ?? true);
  const [top10, setTop10] = useState(snapshot.top10 ?? {top: true, percent: false, value: 10});
  const [labelRule, setLabelRule] = useState(() => initialPivotFilter(snapshot, 'label'));
  const [valueRule, setValueRule] = useState(() => initialPivotFilter(snapshot, 'value'));
  const pivot = snapshot.isPivot ? snapshot.pivot : undefined;
  const pageFilter = !!pivot?.pageFilter;
  const showLabel = !!pivot && !pageFilter && snapshot.isText;
  const showValue = !!pivot && !pageFilter;
  const showCondition = !pivot || (!pageFilter && snapshot.isDate);
  const hasColors = !pivot && (snapshot.colorsFill.length > 1 || snapshot.colorsFont.length > 1);
  const hasDates = snapshot.values.some(value => value.date);
  const [open, setOpen] = useState({color: snapshot.type === TYPES.color, condition: mode === 'condition', values: mode === 'values', label: mode === 'label', value: mode === 'value'});

  const operators = snapshot.isDate ? DATE_OPS : snapshot.isText ? TEXT_OPS : NUMBER_OPS;
  const dynamics = snapshot.isDate ? DATE_DYNAMIC : snapshot.isText ? [] : NUMBER_DYNAMIC;

  const query = search.trim().toLowerCase();
  const matches = useMemo(
    () => snapshot.values.map(value => !query || `${value.text || ''}${value.date ? ` ${dateSearchText(value.date, trans)}` : ''}`.toLowerCase().includes(query)),
    [snapshot.values, query, trans],
  );
  const shown = snapshot.values.map((value, index) => ({value, index})).filter(item => matches[item.index]);
  const effective = snapshot.values.map((_, index) => (query && !addToCurrent ? matches[index] && checked[index] : checked[index]));
  const allShownChecked = shown.every(item => checked[item.index]);
  const rule = mode === 'label' ? labelRule : mode === 'value' ? valueRule : null;

  useLayoutEffect(() => {
    const frame = engine.frame()?.getBoundingClientRect();
    if (!frame || !snapshot.rect) return;
    const width = ref.current?.offsetWidth ?? 300;
    const height = ref.current?.offsetHeight ?? 400;
    const left = Math.max(8, Math.min(window.innerWidth - width - 8, frame.left + snapshot.origin.x + snapshot.rect.x));
    const below = frame.top + snapshot.origin.y + snapshot.rect.y + snapshot.rect.height + 4;
    setPosition({left, top: Math.max(8, Math.min(window.innerHeight - height - 8, below))});
  }, [engine, snapshot]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    const onDown = (event: PointerEvent) => !ref.current?.contains(event.target as Node) && !(event.target as Element).closest?.('[data-floating-ui-portal], [role="listbox"]') && onClose();
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown, true);
    };
  }, [onClose]);

  const done = (command: string, ...args: unknown[]) => {
    void engine.client.host(command, ...args).finally(() => {
      onClose(true);
      engine.focus();
    });
  };

  const toggle = (index: number) => {
    setMode('values');
    setChecked(current => current.map((value, i) => (i === index ? !value : value)));
  };

  const toggleMany = (indices: number[], value: boolean) => {
    const picked = new Set(indices);
    setMode('values');
    setChecked(current => current.map((old, index) => (picked.has(index) ? value : old)));
  };

  const setAll = (value: boolean) => {
    setMode('values');
    setChecked(current => current.map((old, index) => (matches[index] ? value : old)));
  };

  const pickCondition = (key: ConditionKey) => {
    setMode('condition');
    setCondition(key);
    if (key.startsWith('op:')) setFirst(current => ({...current, operator: Number(key.slice(3))}));
    if (key === 'between') {
      setFirst(current => ({...current, operator: OP.greaterOrEqual}));
      setSecond(current => ({...current, operator: OP.lessOrEqual}));
      setAnd(true);
    }
  };

  const conditionReady = () => {
    if (condition === 'none' || condition === 'top10' || condition.startsWith('dyn:')) return true;
    if (condition === 'between') return first.value !== '' && second.value !== '';
    if (condition === 'custom') return first.value !== '' && (!second.operator || second.value !== '');
    return first.value !== '';
  };

  const noCondition = mode === 'condition' ? condition === 'none' : rule ? rule.condition === 'none' : false;

  const apply = () => {
    if (mode === 'values' || noCondition) {
      if (mode !== 'values' && snapshot.type !== TYPES.values && snapshot.type !== TYPES.none) {
        done('cellFilterApplyValues', snapshot.values.map(() => true));
        return;
      }
      if (hasDates) done('cellFilterApplyValues', effective, dateGrouping(snapshot.values, snapshot.timeFormat, effective));
      else done('cellFilterApplyValues', effective);
      return;
    }
    if (mode === 'label' || mode === 'value') {
      const call = pivotFilterCall(mode, mode === 'label' ? labelRule : valueRule);
      if (call) done(...call);
      return;
    }
    if (condition === 'top10') done('cellFilterApplyTop10', top10);
    else if (condition.startsWith('dyn:')) done('cellFilterApplyDynamic', Number(condition.slice(4)));
    else if (condition === 'between' || condition === 'custom') done('cellFilterApplyCustom', {and, conditions: [first, second]});
    else done('cellFilterApplyCustom', {and: true, conditions: [first]});
  };

  const canApply = mode === 'condition' ? conditionReady() : mode === 'values' ? effective.some(Boolean) : pivotFilterReady(mode, mode === 'label' ? labelRule : valueRule, pivot);

  const changeRule = (kind: PivotFilterKind, next: typeof labelRule) => {
    setMode(kind);
    if (kind === 'label') setLabelRule(next);
    else setValueRule(next);
  };

  const valueField = (current: Condition, set: (value: Condition) => void, label: MessageDescriptor) => (
    <TextField
      size="sm"
      aria-label={trans(label)}
      type={snapshot.isDate ? 'date' : 'text'}
      value={current.value}
      placeholder={trans(message('Value'))}
      onChange={event => {
        setMode('condition');
        set({...current, value: event.target.value});
      }}
    />
  );

  const operatorSelect = (current: Condition, set: (value: Condition) => void, allowNone: boolean) => (
    <Select
      size="sm"
      aria-label={trans(message('Condition'))}
      selectedValue={current.operator}
      onSelectionChange={(next: PrimitiveValue) => {
        setMode('condition');
        set({...current, operator: Number(next)});
      }}
    >
      {[
        ...(allowNone
          ? [
              <Option key={0} value={0}>
                <Trans message="None" />
              </Option>,
            ]
          : []),
        ...operators.map(([value, label]) => (
          <Option key={value} value={value}>
            <Trans {...label} />
          </Option>
        )),
      ]}
    </Select>
  );

  return (
    <PopoverSurface ref={ref} role="dialog" width={300} className="flex flex-col" style={{position: 'fixed', left: position?.left ?? -9999, top: position?.top ?? -9999, zIndex: 60}} maxHeight="min(80vh, 640px)">
      <div ref={fade} data-filter-body className="docs-scrollbar docs-scroll-fade min-h-0 flex-auto overflow-y-auto">
        {!pageFilter && (
          <>
            <OptionRow icon={<SortAscendingIcon size="sm" />} label={snapshot.isText ? <Trans message="Sort A to Z" /> : <Trans message="Sort smallest to largest" />} checked={snapshot.sortState === SORT.asc} onSelect={() => done('cellFilterSort', 'asc')} />
            <OptionRow icon={<SortDescendingIcon size="sm" />} label={snapshot.isText ? <Trans message="Sort Z to A" /> : <Trans message="Sort largest to smallest" />} checked={snapshot.sortState === SORT.desc} onSelect={() => done('cellFilterSort', 'desc')} />
            <div className="mx-10 my-6 h-px bg-divider" />
          </>
        )}
        {hasColors && (
          <Section title={<Trans message="Filter or sort by color" />} open={open.color} onToggle={() => setOpen(current => ({...current, color: !current.color}))}>
            {snapshot.colorsFill.length > 1 && (
              <>
                <span className="text-xs text-muted">
                  <Trans message="Cell color: click to filter" />
                </span>
                <ColorRow colors={snapshot.colorsFill} fill active={snapshot.color?.fill ? snapshot.color.color : false} onPick={index => done('cellFilterApplyColor', true, index)} />
                <Button variant="text" size="xs" className="self-start" onClick={() => done('cellFilterSort', 'fill', 0)}>
                  <Trans message="Sort the first color on top" />
                </Button>
              </>
            )}
            {snapshot.colorsFont.length > 1 && (
              <>
                <span className="text-xs text-muted">
                  <Trans message="Text color: click to filter" />
                </span>
                <ColorRow colors={snapshot.colorsFont} fill={false} active={snapshot.color && !snapshot.color.fill ? snapshot.color.color : false} onPick={index => done('cellFilterApplyColor', false, index)} />
              </>
            )}
          </Section>
        )}
        {showLabel && (
          <Section title={<Trans message="Label filter" />} open={open.label} onToggle={() => setOpen(current => ({...current, label: !current.label}))}>
            <PivotLabelFilter snapshot={snapshot} state={labelRule} onChange={next => changeRule('label', next)} />
          </Section>
        )}
        {showValue && (
          <Section title={<Trans message="Value filter" />} open={open.value} onToggle={() => setOpen(current => ({...current, value: !current.value}))}>
            <PivotValueFilter snapshot={snapshot} state={valueRule} onChange={next => changeRule('value', next)} />
          </Section>
        )}
        {showCondition && (
          <Section title={<Trans message="Filter by condition" />} open={open.condition} onToggle={() => setOpen(current => ({...current, condition: !current.condition}))}>
            <Select size="sm" aria-label={trans(message('Condition'))} selectedValue={condition} onSelectionChange={(next: PrimitiveValue) => pickCondition(String(next))}>
              {[
                <Option key="none" value="none">
                  <Trans message="None" />
                </Option>,
                ...operators.map(([value, label]) => (
                  <Option key={`op:${value}`} value={`op:${value}`}>
                    <Trans {...label} />
                  </Option>
                )),
                ...(!snapshot.isText
                  ? [
                      <Option key="between" value="between">
                        <Trans message="Is between" />
                      </Option>,
                    ]
                  : []),
                ...(!snapshot.isText && !snapshot.isDate
                  ? [
                      <Option key="top10" value="top10">
                        <Trans message="Top or bottom items" />
                      </Option>,
                    ]
                  : []),
                ...dynamics.map(([value, label]) => (
                  <Option key={`dyn:${value}`} value={`dyn:${value}`}>
                    <Trans {...label} />
                  </Option>
                )),
                <Option key="custom" value="custom">
                  <Trans message="Custom: two conditions" />
                </Option>,
              ]}
            </Select>
            {condition.startsWith('op:') && valueField(first, setFirst, message('Value'))}
            {condition === 'between' && (
              <div className="grid grid-cols-2 gap-6">
                {valueField(first, setFirst, message('From'))}
                {valueField(second, setSecond, message('To'))}
              </div>
            )}
            {condition === 'top10' && (
              <div className="grid grid-cols-[1fr_72px_1fr] gap-6">
                <Select size="sm" aria-label={trans(message('Top or bottom'))} selectedValue={top10.top ? 'top' : 'bottom'} onSelectionChange={next => setTop10({...top10, top: next === 'top'})}>
                  <Option value="top">
                    <Trans message="Top" />
                  </Option>
                  <Option value="bottom">
                    <Trans message="Bottom" />
                  </Option>
                </Select>
                <TextField size="sm" aria-label={trans(message('Count'))} type="number" min={1} max={500} value={String(top10.value)} onChange={event => setTop10({...top10, value: Math.max(1, Math.min(500, Number(event.target.value) || 1))})} />
                <Select size="sm" aria-label={trans(message('Unit'))} selectedValue={top10.percent ? 'percent' : 'items'} onSelectionChange={next => setTop10({...top10, percent: next === 'percent'})}>
                  <Option value="items">
                    <Trans message="Items" />
                  </Option>
                  <Option value="percent">
                    <Trans message="Percent" />
                  </Option>
                </Select>
              </div>
            )}
            {condition === 'custom' && (
              <div className="flex flex-col gap-6">
                {operatorSelect(first, setFirst, false)}
                {valueField(first, setFirst, message('First value'))}
                <RadioGroup orientation="horizontal" className="flex gap-16 py-2">
                  <Radio checked={and} onChange={() => setAnd(true)}>
                    <Trans message="And" />
                  </Radio>
                  <Radio checked={!and} onChange={() => setAnd(false)}>
                    <Trans message="Or" />
                  </Radio>
                </RadioGroup>
                {operatorSelect(second, setSecond, true)}
                {second.operator > 0 && valueField(second, setSecond, message('Second value'))}
                {snapshot.isText && (
                  <span className="text-xs text-muted">
                    <Trans message="Use ? for any single character and * for any series of characters." />
                  </span>
                )}
              </div>
            )}
          </Section>
        )}
        <Section title={<Trans message="Filter by values" />} open={open.values} onToggle={() => setOpen(current => ({...current, values: !current.values}))}>
          <SearchField size="sm" value={search} placeholder={trans(message('Search'))} onChange={setSearch} />
          <div className="flex items-center gap-12 text-xs">
            <button type="button" className="text-primary hover:underline" onClick={() => setAll(true)}>
              {query ? <Trans message="Select all results" /> : <Trans message="Select all" />}
            </button>
            <button type="button" className="text-primary hover:underline" onClick={() => setAll(false)}>
              <Trans message="Clear" />
            </button>
            <span className="ml-auto text-muted">
              <Trans message=":count shown" values={{count: shown.length}} />
            </span>
          </div>
          {query && shown.length > 0 && (
            <Checkbox size="sm" checked={addToCurrent} onChange={event => setAddToCurrent(event.target.checked)}>
              <Trans message="Add these to the current filter" />
            </Checkbox>
          )}
          <div className="docs-scrollbar -mx-4 flex max-h-[220px] flex-col overflow-y-auto px-4" role="group">
            {shown.length ? (
              <>
                {hasDates && <FilterDateTree values={snapshot.values} timeFormat={snapshot.timeFormat} checked={checked} matches={matches} searching={!!query} onToggle={toggleMany} />}
                {shown
                  .filter(({value}) => !value.date)
                  .map(({value, index}) => (
                    <label key={index} className={clsx('flex h-32 flex-shrink-0 cursor-pointer items-center gap-8 rounded-lg text-sm hover:bg-hover', hasDates ? 'pl-[26px] pr-6' : 'px-6')}>
                      <Checkbox size="sm" checked={checked[index]} onChange={() => toggle(index)} />
                      <span className="min-w-0 flex-auto truncate">{value.text === '' ? <Trans message="(Blanks)" /> : value.text}</span>
                      {value.repeats > 1 && <span className="text-xs tabular-nums text-muted">{value.repeats}</span>}
                    </label>
                  ))}
              </>
            ) : (
              <span className="px-6 py-8 text-sm text-muted">
                <Trans message="No matching values" />
              </span>
            )}
          </div>
          {!allShownChecked && !effective.some(Boolean) && (
            <span className="text-xs text-danger">
              <Trans message="Choose at least one value." />
            </span>
          )}
        </Section>
      </div>
      <div className="mt-4 flex flex-shrink-0 items-center gap-8 border-t border-divider px-6 pt-10">
        <Button variant="text" size="xs" disabled={snapshot.type === TYPES.none} onClick={() => done('cellFilterClearColumn')}>
          <Trans message="Clear filter" />
        </Button>
        <Button variant="outline" size="xs" className="ml-auto" onClick={() => onClose(false)}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" size="xs" disabled={!canApply} onClick={apply}>
          <Trans message="OK" />
        </Button>
      </div>
    </PopoverSurface>
  );
}
