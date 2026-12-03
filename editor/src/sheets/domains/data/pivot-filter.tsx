import {useMemo} from 'react';
import {message, type MessageDescriptor, Trans, useTrans} from '../../../i18n';
import {ComboBox, Option, type PrimitiveValue, Select, TextField} from '../../../ui';
import {type Condition, NUMBER_OPS, OP, TEXT_OPS, TYPES} from './filter-conditions';

export interface PivotInfo {
  field: string;
  dataFields: string[];
  dataField: number;
  top10Sum: boolean;
  pageFilter: boolean;
}

export type PivotFilterKind = 'label' | 'value';

interface PivotFilterState {
  condition: string;
  first: string;
  second: string;
  dataField: number;
  top: boolean;
  count: number;
  unit: 'items' | 'percent' | 'sum';
}

interface PivotSource {
  type: number;
  values: {text: string}[];
  custom?: {and: boolean; conditions: Condition[]};
  top10?: {top: boolean; percent: boolean; value: number};
  pivot?: PivotInfo;
}

export function pivotFilterKind(snapshot: PivotSource): PivotFilterKind | null {
  const pivot = snapshot.pivot;
  if (!pivot) return null;
  if (pivot.dataField > 0 && (snapshot.type === TYPES.custom || snapshot.type === TYPES.top10)) return 'value';
  if (pivot.dataField === 0 && snapshot.type === TYPES.custom) return 'label';
  return null;
}

function pivotDataFields(pivot: PivotInfo | undefined): [number, string][] {
  return (pivot?.dataFields ?? []).map((name, index): [number, string] => [index + 1, name]).filter(([, name]) => !!name);
}

export function initialPivotFilter(snapshot: PivotSource, kind: PivotFilterKind): PivotFilterState {
  const pivot = snapshot.pivot;
  const fields = pivotDataFields(pivot);
  const chosen = pivot && pivot.dataField > 0 && fields.some(([index]) => index === pivot.dataField) ? pivot.dataField : fields[0]?.[0] ?? 1;
  const base: PivotFilterState = {condition: 'none', first: '', second: '', dataField: chosen, top: true, count: 10, unit: 'items'};
  if (pivotFilterKind(snapshot) !== kind) return base;
  if (snapshot.type === TYPES.top10 && snapshot.top10) {
    return {...base, condition: 'top10', top: snapshot.top10.top, count: snapshot.top10.value || 10, unit: pivot?.top10Sum ? 'sum' : snapshot.top10.percent ? 'percent' : 'items'};
  }
  const [first, second] = snapshot.custom?.conditions ?? [];
  if (first && second && snapshot.custom?.and && first.operator === OP.greaterOrEqual && second.operator === OP.lessOrEqual) return {...base, condition: 'between', first: first.value, second: second.value};
  if (first && second && !snapshot.custom?.and && first.operator === OP.less && second.operator === OP.greater) return {...base, condition: 'notBetween', first: first.value, second: second.value};
  if (first) return {...base, condition: `op:${first.operator}`, first: first.value};
  return base;
}

export function pivotFilterReady(kind: PivotFilterKind, state: PivotFilterState, pivot: PivotInfo | undefined) {
  if (state.condition === 'none') return true;
  if (kind === 'value' && !pivotDataFields(pivot).length) return false;
  if (state.condition === 'top10') return state.count > 0;
  if (state.condition === 'between' || state.condition === 'notBetween') return state.first !== '' && state.second !== '';
  return state.first !== '';
}

export function pivotFilterCall(kind: PivotFilterKind, state: PivotFilterState): [string, ...unknown[]] | null {
  const dataField = kind === 'value' ? state.dataField : 0;
  if (state.condition === 'top10') return ['cellFilterApplyTop10', {top: state.top, percent: state.unit === 'percent', sum: state.unit === 'sum', value: state.count}, dataField];
  if (state.condition === 'between') {
    return ['cellFilterApplyCustom', {and: true, conditions: [{operator: OP.greaterOrEqual, value: state.first}, {operator: OP.lessOrEqual, value: state.second}]}, dataField];
  }
  if (state.condition === 'notBetween') {
    return ['cellFilterApplyCustom', {and: false, conditions: [{operator: OP.less, value: state.first}, {operator: OP.greater, value: state.second}]}, dataField];
  }
  if (state.condition.startsWith('op:')) return ['cellFilterApplyCustom', {and: true, conditions: [{operator: Number(state.condition.slice(3)), value: state.first}]}, dataField];
  return null;
}

function sortedItems(values: {text: string}[]) {
  const numeric = (text: string) => text.trim() !== '' && Number.isFinite(Number(text));
  return [...new Set(values.map(value => value.text).filter(text => text !== ''))].sort((a, b) => {
    const na = numeric(a);
    const nb = numeric(b);
    if (na !== nb) return na ? -1 : 1;
    if (na) return Number(a) - Number(b);
    return a.toLowerCase() < b.toLowerCase() ? -1 : a.toLowerCase() > b.toLowerCase() ? 1 : 0;
  });
}

interface PivotFilterProps {
  snapshot: PivotSource;
  state: PivotFilterState;
  onChange: (next: PivotFilterState) => void;
}

function ConditionSelect({state, onChange, options}: {state: PivotFilterState; onChange: (next: PivotFilterState) => void; options: [string, MessageDescriptor][]}) {
  const {trans} = useTrans();
  return (
    <Select size="sm" aria-label={trans(message('Condition'))} selectedValue={state.condition} onSelectionChange={(next: PrimitiveValue) => onChange({...state, condition: String(next)})}>
      {options.map(([value, label]) => (
        <Option key={value} value={value}>
          <Trans {...label} />
        </Option>
      ))}
    </Select>
  );
}

const ranged = (condition: string) => condition === 'between' || condition === 'notBetween';

const withValue = (state: PivotFilterState, key: 'first' | 'second', text: string): PivotFilterState => (key === 'first' ? {...state, first: text} : {...state, second: text});

export function PivotLabelFilter({snapshot, state, onChange}: PivotFilterProps) {
  const {trans} = useTrans();
  const items = useMemo(() => sortedItems(snapshot.values), [snapshot.values]);
  const options: [string, MessageDescriptor][] = [
    ['none', message('None')],
    ...TEXT_OPS.map(([value, label]): [string, MessageDescriptor] => [`op:${value}`, label]),
    ['between', message('Is between')],
    ['notBetween', message('Is not between')],
  ];
  const field = (key: 'first' | 'second', label: MessageDescriptor) => (
    <ComboBox
      size="sm"
      aria-label={trans(label)}
      placeholder={trans(message('Value'))}
      allowCustomValue
      inputValue={state[key]}
      onInputValueChange={text => onChange(withValue(state, key, text))}
      selectedValue={state[key]}
      onSelectionChange={(next: PrimitiveValue) => onChange(withValue(state, key, String(next)))}
    >
      {items.map(text => (
        <Option key={text} value={text}>
          {text}
        </Option>
      ))}
    </ComboBox>
  );
  return (
    <>
      <ConditionSelect state={state} onChange={onChange} options={options} />
      {state.condition !== 'none' &&
        (ranged(state.condition) ? (
          <div className="grid grid-cols-2 gap-6">
            {field('first', message('From'))}
            {field('second', message('To'))}
          </div>
        ) : (
          field('first', message('Value'))
        ))}
      {state.condition !== 'none' && (
        <span className="text-xs text-muted">
          <Trans message="Use ? for any single character and * for any series of characters." />
        </span>
      )}
    </>
  );
}

export function PivotValueFilter({snapshot, state, onChange}: PivotFilterProps) {
  const {trans} = useTrans();
  const fields = pivotDataFields(snapshot.pivot);
  if (!fields.length) {
    return (
      <span className="text-xs text-muted">
        <Trans message="You need at least one field in the Values area in order to apply a value filter." />
      </span>
    );
  }
  const options: [string, MessageDescriptor][] = [
    ['none', message('None')],
    ...NUMBER_OPS.map(([value, label]): [string, MessageDescriptor] => [`op:${value}`, label]),
    ['between', message('Is between')],
    ['notBetween', message('Is not between')],
    ['top10', message('Top or bottom items')],
  ];
  const fieldSelect = (
    <Select
      size="sm"
      aria-label={trans(message('Value field'))}
      className="min-w-0 flex-auto"
      selectedValue={state.dataField}
      onSelectionChange={(next: PrimitiveValue) => onChange({...state, dataField: Number(next)})}
    >
      {fields.map(([index, name]) => (
        <Option key={index} value={index}>
          {name}
        </Option>
      ))}
    </Select>
  );
  const input = (key: 'first' | 'second', label: MessageDescriptor) => (
    <TextField size="sm" aria-label={trans(label)} placeholder={trans(message('Value'))} value={state[key]} onChange={event => onChange(withValue(state, key, event.target.value))} />
  );
  return (
    <>
      <ConditionSelect state={state} onChange={onChange} options={options} />
      {state.condition === 'top10' && (
        <>
          <div className="grid grid-cols-[1fr_72px_1fr] gap-6">
            <Select size="sm" aria-label={trans(message('Top or bottom'))} selectedValue={state.top ? 'top' : 'bottom'} onSelectionChange={next => onChange({...state, top: next === 'top'})}>
              <Option value="top">
                <Trans message="Top" />
              </Option>
              <Option value="bottom">
                <Trans message="Bottom" />
              </Option>
            </Select>
            <TextField
              size="sm"
              aria-label={trans(message('Count'))}
              type="number"
              min={1}
              max={state.unit === 'sum' ? undefined : 500}
              value={String(state.count)}
              onChange={event => onChange({...state, count: Math.max(1, Math.min(state.unit === 'sum' ? Number.MAX_SAFE_INTEGER : 500, Math.round(Number(event.target.value)) || 1))})}
            />
            <Select size="sm" aria-label={trans(message('Unit'))} selectedValue={state.unit} onSelectionChange={next => onChange({...state, unit: next as PivotFilterState['unit']})}>
              <Option value="items">
                <Trans message="Items" />
              </Option>
              <Option value="percent">
                <Trans message="Percent" />
              </Option>
              <Option value="sum">
                <Trans message="Sum" />
              </Option>
            </Select>
          </div>
          <div className="flex items-center gap-8">
            <span className="text-xs text-muted">
              <Trans message="by" />
            </span>
            {fieldSelect}
          </div>
        </>
      )}
      {state.condition !== 'none' && state.condition !== 'top10' && (
        <>
          {fieldSelect}
          {ranged(state.condition) ? (
            <div className="grid grid-cols-2 gap-6">
              {input('first', message('From'))}
              {input('second', message('To'))}
            </div>
          ) : (
            input('first', message('Value'))
          )}
        </>
      )}
    </>
  );
}
