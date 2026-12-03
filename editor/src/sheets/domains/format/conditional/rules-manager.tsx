import {useEffect, useMemo, useState} from 'react';
import clsx from 'clsx';
import {ArrowDownIcon, ArrowUpIcon, DeleteIcon, EditIcon, LockIcon, PlusIcon} from '@drime-docs/icons';
import {message, type MessageDescriptor, Trans, useTrans} from '../../../../i18n';
import {Button, Dialog, DialogBody, DialogFooter, DialogHeader, IconButton, Option, type PrimitiveValue, Select, TextField, Tooltip, useDialogContext} from '../../../../ui';
import {useEngine, type EngineHandle} from '../../../../engine/engine-context';
import {openEngineDialog} from '../../../../shell/engine-dialog';
import {averageSubtype} from './editor-model';
import {AVERAGE_RULES, CF, DATE_RULES, OP, OPERATORS, type RuleData} from './model';
import {RuleEditorDialog, type RulePreset} from './rule-editor';

type Scope = 'selection' | 'worksheet' | 'table' | 'pivot';

const SCOPES: {value: Scope; label: MessageDescriptor}[] = [
  {value: 'selection', label: message('Current selection')},
  {value: 'worksheet', label: message('This sheet')},
  {value: 'table', label: message('This table')},
  {value: 'pivot', label: message('This pivot table')},
];

interface Row extends RuleData {
  key: string;
  changed?: boolean;
}

function ruleName(rule: RuleData): MessageDescriptor {
  switch (rule.type) {
    case CF.aboveAverage:
      return AVERAGE_RULES[averageSubtype(rule)]?.label ?? message('Average');
    case CF.beginsWith:
      return message('Begins with :text', {values: {text: rule.text ?? ''}});
    case CF.endsWith:
      return message('Ends with :text', {values: {text: rule.text ?? ''}});
    case CF.containsText:
      return message('Contains :text', {values: {text: rule.text ?? ''}});
    case CF.notContainsText:
      return message('Does not contain :text', {values: {text: rule.text ?? ''}});
    case CF.cellIs: {
      if (rule.operator === OP.between) return message('Cell value between :a and :b', {values: {a: rule.value1 ?? '', b: rule.value2 ?? ''}});
      if (rule.operator === OP.notBetween) return message('Cell value not between :a and :b', {values: {a: rule.value1 ?? '', b: rule.value2 ?? ''}});
      const sign = OPERATORS.find(item => item.value === rule.operator)?.sign ?? '';
      return message('Cell value :sign :value', {values: {sign, value: rule.value1 ?? ''}});
    }
    case CF.colorScale:
      return message('Color scale');
    case CF.dataBar:
      return message('Data bar');
    case CF.iconSet:
      return message('Icon set');
    case CF.expression:
      return message('Formula: :formula', {values: {formula: rule.value1 ?? ''}});
    case CF.containsBlanks:
      return message('Contains blanks');
    case CF.notContainsBlanks:
      return message('Does not contain blanks');
    case CF.containsErrors:
      return message('Contains errors');
    case CF.notContainsErrors:
      return message('Does not contain errors');
    case CF.duplicateValues:
      return message('Duplicate values');
    case CF.uniqueValues:
      return message('Unique values');
    case CF.timePeriod:
      return DATE_RULES.find(item => item.value === rule.period)?.label ?? message('Date');
    case CF.top10:
      return rule.bottom
        ? message('Bottom :rank', {values: {rank: `${rule.rank ?? 10}${rule.percent ? '%' : ''}`}})
        : message('Top :rank', {values: {rank: `${rule.rank ?? 10}${rule.percent ? '%' : ''}`}});
    default:
      return message('Rule');
  }
}

export async function addRule(engine: EngineHandle, preset?: RulePreset) {
  const rule = await openEngineDialog<{preset?: RulePreset}, RuleData>(engine, RuleEditorDialog, {preset});
  if (rule) await engine.client.host('cellCfAdd', rule);
}

export function RulesManagerDialog() {
  const {close} = useDialogContext();
  const engine = useEngine();
  const {trans} = useTrans();
  const [scope, setScope] = useState<Scope>('selection');
  const [rows, setRows] = useState<Row[]>([]);
  const [range, setRange] = useState('');
  const [deleted, setDeleted] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [rangeErrors, setRangeErrors] = useState<Record<string, boolean>>({});
  const [loaded, setLoaded] = useState(false);
  const [counter, setCounter] = useState(0);

  const load = async (next: Scope) => {
    const result = await engine.client.host<{range: string; rules: RuleData[]}>('cellCfList', next);
    if (!result) return;
    setRange(result.range);
    setRows(current => {
      const known = new Map(current.map(row => [row.key, row]));
      const fresh = result.rules.map(rule => known.get(rule.id ?? '') ?? {...rule, key: rule.id ?? ''});
      const added = current.filter(row => !row.id);
      return [...added, ...fresh.filter(row => !deleted.includes(row.key))];
    });
    setLoaded(true);
  };

  useEffect(() => {
    void load(scope);
  }, []);

  const visible = useMemo(() => rows.filter(row => scope === 'worksheet' || row.visible !== false || !row.id), [rows, scope]);
  const ordered = useMemo(() => [...visible].sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0)), [visible]);
  const current = ordered.find(row => row.key === selected) ?? ordered[0];

  const update = (key: string, next: Partial<Row>) => setRows(list => list.map(row => (row.key === key ? {...row, ...next, changed: true} : row)));

  const refreshPreview = async (row: Row) => {
    const image = await engine.client.host<string | null>('cellCfPreview', row);
    setRows(list => list.map(item => (item.key === row.key ? {...item, preview: image} : item)));
  };

  const edit = async () => {
    if (!current) return;
    const rule = await openEngineDialog<{initial: RuleData}, RuleData>(engine, RuleEditorDialog, {initial: current});
    if (!rule) return;
    const next = {...current, ...rule, key: current.key, changed: true};
    setRows(list => list.map(row => (row.key === current.key ? next : row)));
    void refreshPreview(next);
  };

  const create = async () => {
    const rule = await openEngineDialog<{preset?: RulePreset}, RuleData>(engine, RuleEditorDialog, {});
    if (!rule) return;
    const key = `new-${counter}`;
    setCounter(value => value + 1);
    const row: Row = {...rule, key, range, priority: 0, changed: true, activeSheet: true, visible: true};
    setRows(list => [row, ...list.map(item => ({...item, priority: (item.priority ?? 0) + 1, changed: true}))]);
    setSelected(key);
    void refreshPreview(row);
  };

  const remove = () => {
    if (!current) return;
    if (current.id) setDeleted(list => [...list, current.id as string]);
    setRows(list => list.filter(row => row.key !== current.key));
    setSelected(null);
  };

  const move = (direction: -1 | 1) => {
    if (!current) return;
    const index = ordered.findIndex(row => row.key === current.key);
    const other = ordered[index + direction];
    if (!other) return;
    const a = current.priority ?? index;
    const b = other.priority ?? index + direction;
    setRows(list => list.map(row => (row.key === current.key ? {...row, priority: b, changed: true} : row.key === other.key ? {...row, priority: a, changed: true} : row)));
  };

  const checkRange = async (row: Row, value: string) => {
    update(row.key, {range: value});
    const problem = await engine.client.host<string | null>('cellCfCheckRange', value);
    setRangeErrors(errors => ({...errors, [row.key]: !!problem}));
  };

  const apply = async () => {
    if (Object.values(rangeErrors).some(Boolean)) return;
    const normalized = [...rows].sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0)).map((row, index) => ({...row, priority: index + 1}));
    const changed = normalized
      .filter(row => row.changed || !row.id)
      .map(row => {
        const rule: Partial<Row> = {...row};
        (['key', 'changed', 'preview', 'visible', 'locked', 'activeSheet'] as const).forEach(field => delete rule[field]);
        return rule as RuleData;
      });
    await engine.client.host('cellCfApply', {rules: changed, deleted});
    close(true);
  };

  const index = current ? ordered.findIndex(row => row.key === current.key) : -1;

  return (
    <Dialog size="w-[720px]">
      <DialogHeader>
        <Trans message="Conditional formatting rules" />
      </DialogHeader>
      <DialogBody>
        <div className="flex h-[460px] flex-col gap-12">
          <div className="flex items-end justify-between gap-12">
            <Select
              label={<Trans message="Show rules for" />}
              selectedValue={scope}
              className="w-[240px]"
              onSelectionChange={(next: PrimitiveValue) => {
                setScope(next as Scope);
                void load(next as Scope);
              }}
            >
              {SCOPES.map(item => (
                <Option key={item.value} value={item.value}>
                  <Trans {...item.label} />
                </Option>
              ))}
            </Select>
            <div className="flex items-center gap-4">
              <Button variant="outline" startIcon={<PlusIcon size="sm" />} onClick={() => void create()}>
                <Trans message="New rule" />
              </Button>
              <Tooltip label={<Trans message="Edit rule" />}>
                <IconButton aria-label={trans(message('Edit rule'))} disabled={!current || current.locked} onClick={() => void edit()}>
                  <EditIcon size="sm" />
                </IconButton>
              </Tooltip>
              <Tooltip label={<Trans message="Move up" />}>
                <IconButton aria-label={trans(message('Move up'))} disabled={index <= 0} onClick={() => move(-1)}>
                  <ArrowUpIcon size="sm" />
                </IconButton>
              </Tooltip>
              <Tooltip label={<Trans message="Move down" />}>
                <IconButton aria-label={trans(message('Move down'))} disabled={index < 0 || index >= ordered.length - 1} onClick={() => move(1)}>
                  <ArrowDownIcon size="sm" />
                </IconButton>
              </Tooltip>
              <Tooltip label={<Trans message="Delete rule" />}>
                <IconButton aria-label={trans(message('Delete rule'))} disabled={!current || current.locked} onClick={remove}>
                  <DeleteIcon size="sm" />
                </IconButton>
              </Tooltip>
            </div>
          </div>
          <div className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_120px] gap-12 px-12 text-xs text-muted">
            <span>
              <Trans message="Rule" />
            </span>
            <span>
              <Trans message="Applies to" />
            </span>
            <span>
              <Trans message="Format" />
            </span>
          </div>
          <div role="listbox" aria-label={trans(message('Rules'))} className="docs-scrollbar flex min-h-0 flex-auto flex-col gap-4 overflow-y-auto rounded-[16px] bg-alt p-6">
            {loaded && !ordered.length && (
              <div className="flex flex-auto items-center justify-center text-sm text-muted">
                <Trans message="No rules yet. Add one to highlight cells automatically." />
              </div>
            )}
            {ordered.map(row => (
              <div
                key={row.key}
                role="option"
                aria-selected={row.key === current?.key}
                data-rule={row.key}
                className={clsx('grid cursor-default grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_120px] items-center gap-12 rounded-[12px] px-12 py-6', row.key === current?.key ? 'bg-paper shadow-sm' : 'hover:bg-hover')}
                onClick={() => setSelected(row.key)}
                onDoubleClick={() => void edit()}
              >
                <span className="flex min-w-0 items-center gap-6 text-sm text-main">
                  {row.locked && <LockIcon size="xs" className="flex-shrink-0 text-muted" />}
                  <span className="truncate">
                    <Trans {...ruleName(row)} />
                  </span>
                </span>
                <TextField
                  aria-label={trans(message('Applies to'))}
                  value={row.range ?? ''}
                  disabled={row.locked || row.activeSheet === false}
                  invalid={!!rangeErrors[row.key]}
                  onFocus={() => setSelected(row.key)}
                  onKeyDown={event => event.stopPropagation()}
                  onChange={event => void checkRange(row, event.target.value)}
                />
                <span className="flex h-28 items-center justify-center overflow-hidden rounded-[8px] bg-paper">
                  {row.preview ? <img src={row.preview} alt="" className="max-h-[24px]" /> : <span className="text-xs text-muted">—</span>}
                </span>
              </div>
            ))}
          </div>
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" disabled={Object.values(rangeErrors).some(Boolean)} onClick={() => void apply()}>
          <Trans message="Apply" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
