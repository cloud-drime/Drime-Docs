import {useEffect, useMemo, useRef, useState} from 'react';
import clsx from 'clsx';
import {message, type MessageDescriptor, Trans, useTrans} from '../../../i18n';
import {Button, Dialog, DialogBody, DialogFooter, DialogHeader, IconButton, Option, type PrimitiveValue, SearchField, Select, TextField, Tooltip, useDialogContext} from '../../../ui';
import {useEngine, type EngineHandle} from '../../../engine/engine-context';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {
  allFunctions,
  type FormulaFunction,
  functionArgs,
  functionDescription,
  pushRecentFunction,
  searchFunctions,
  sortedGroups,
  useFormulaCatalogue,
  useRecentFunctions,
} from './catalogue';
import {FunctionScrollList} from './function-list';
import {RangeSelectIcon} from './icons';
import {pickRange, SELECTION_DIALOG} from './range-picker';
import {ARGUMENT_TYPE, argumentDescription, argumentModel, argumentName, argumentTypeAt, type ArgumentTypes, flatTypes} from './signature';

const RECENT = 'recent';
const ALL = 'all';

function InsertFunctionDialog() {
  const {close} = useDialogContext<FormulaFunction>();
  const catalogue = useFormulaCatalogue();
  const recent = useRecentFunctions();
  const {trans} = useTrans();
  const [group, setGroup] = useState(RECENT);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const groups = useMemo(() => (catalogue ? sortedGroups(catalogue, trans) : []), [catalogue, trans]);

  const functions = useMemo(() => {
    if (!catalogue) return [];
    if (query.trim()) return searchFunctions(catalogue, query);
    if (group === RECENT) return recent.map(name => catalogue.functions[name]).filter((fn): fn is FormulaFunction => !!fn);
    if (group === ALL) return allFunctions(catalogue);
    return groups.find(item => item.id === group)?.functions ?? [];
  }, [catalogue, query, group, recent, groups]);

  useEffect(() => setActive(0), [functions]);
  const current = functions[active];

  return (
    <Dialog size="md">
      <DialogHeader>
        <Trans message="Insert function" />
      </DialogHeader>
      <DialogBody>
        <div className="flex flex-col gap-12">
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder={trans(message('Find function'))}
            autoFocus
            onKeyDown={event => {
              if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault();
                if (functions.length) setActive(index => (index + (event.key === 'ArrowDown' ? 1 : functions.length - 1)) % functions.length);
              } else if (event.key === 'Enter') {
                event.preventDefault();
                if (current) close(current);
              }
            }}
          />
          <Select
            label={<Trans message="Category" />}
            disabled={!!query.trim()}
            selectedValue={group}
            onSelectionChange={(value: PrimitiveValue) => setGroup(String(value))}
          >
            {[
              <Option key={RECENT} value={RECENT}>
                <Trans message="Recently used" />
              </Option>,
              <Option key={ALL} value={ALL}>
                <Trans message="All" />
              </Option>,
              ...groups.map(item => (
                <Option key={item.id} value={item.id}>
                  {item.label}
                </Option>
              )),
            ]}
          </Select>
          <div className="rounded-xl bg-alt p-4">
            {functions.length ? (
              <div onDoubleClick={() => current && close(current)}>
                <FunctionScrollList functions={functions} active={active} height={240} onPick={fn => setActive(functions.indexOf(fn))} />
              </div>
            ) : (
              <div className="flex h-[240px] items-center justify-center text-sm text-muted">
                <Trans message="No function found" />
              </div>
            )}
          </div>
          <div className="h-[72px] overflow-hidden">
            {current && catalogue && (
              <>
                <div className="truncate text-sm">
                  <span className="font-semibold">{current.locale}</span>
                  <span className="text-muted">{functionArgs(current, catalogue.separator)}</span>
                </div>
                <p className="mt-4 line-clamp-2 text-sm text-muted">{functionDescription(current, trans)}</p>
              </>
            )}
          </div>
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" disabled={!current} onClick={() => current && close(current)}>
          <Trans message="OK" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

export interface WizardInfo {
  name: string;
  origin: string;
  min: number;
  max: number;
  types: ArgumentTypes;
  values: (string | null | undefined)[];
  results: (string | null | undefined)[];
  functionResult: string | null;
  formulaResult: string | null;
}

interface WizardState {
  values: string[];
  results: (string | null)[];
  count: number;
  functionResult: string | null;
  formulaResult: string | null;
  focus: number;
}

type WizardResult = {ok: true} | {pick: WizardState};

interface ArgumentsResponse {
  results: (string | null)[];
  values: (string | null)[];
  functionResult: string | null;
  formulaResult: string | null;
}

const TYPE_LABELS: Record<number, MessageDescriptor> = {
  [ARGUMENT_TYPE.number]: message('number'),
  [ARGUMENT_TYPE.text]: message('text'),
  [ARGUMENT_TYPE.reference]: message('reference'),
  [ARGUMENT_TYPE.any]: message('any'),
  [ARGUMENT_TYPE.logical]: message('logical'),
  [ARGUMENT_TYPE.array]: message('array'),
};

function initialState(info: WizardInfo): WizardState {
  const repeated = info.types.find(type => Array.isArray(type)) as number[] | undefined;
  let count = flatTypes(info.types).length;
  if (repeated?.length) {
    while (count < info.values.length) count += repeated.length;
    if (count === 1 && repeated.length < info.max) count += repeated.length;
  }
  return {
    values: Array.from({length: count}, (_, index) => String(info.values[index] ?? '')),
    results: Array.from({length: count}, (_, index) => info.results[index] ?? null),
    count,
    functionResult: info.functionResult,
    formulaResult: info.formulaResult,
    focus: 0,
  };
}

function argumentValues(values: string[]): string[] {
  const last = values.reduce((found, value, index) => (value ? index : found), -1);
  return values.slice(0, last + 1);
}

function shown(value: string | null | undefined) {
  return value === null || value === undefined ? '' : String(value);
}

function FunctionWizardDialog({info, state: initial}: {info: WizardInfo; state: WizardState}) {
  const {close} = useDialogContext<WizardResult>();
  const engine = useEngine();
  const catalogue = useFormulaCatalogue();
  const {trans} = useTrans();
  const [state, setState] = useState(initial);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const fn = catalogue?.functions[info.origin];
  const separator = catalogue?.separator ?? ',';
  const args = fn ? functionArgs(fn, separator) : '()';
  const model = useMemo(() => argumentModel(args, separator, info.types, info.min, info.max, fn?.argDescriptions ?? []), [args, separator, info, fn]);
  const fallbackName = (n: number | null) => trans(n === null ? message('Argument') : message('Argument :n', {values: {n}}));
  const repeated = model.repeated;
  const focused = Math.min(state.focus, state.count - 1);

  useEffect(() => {
    const target = inputs.current[initial.focus];
    target?.focus();
  }, [initial.focus]);

  const update = (index: number, value: string, end: boolean) => {
    const values = [...state.values];
    values[index] = value;
    setState(previous => ({...previous, values}));
    void engine.client
      .host<ArgumentsResponse | null>('cellFormulaArguments', argumentValues(values), index, argumentTypeAt(info.types, index), info.origin, end)
      .then(response => {
        if (!response) return;
        setState(previous => {
          const results = [...previous.results];
          results[index] = response.results[index] ?? null;
          const nextValues = [...previous.values];
          if (end && response.values[index] !== undefined && response.values[index] !== null) nextValues[index] = String(response.values[index]);
          return {...previous, values: nextValues, results, functionResult: response.functionResult, formulaResult: response.formulaResult};
        });
      })
      .catch(() => {});
  };

  const onFocus = (index: number) => {
    setState(previous => {
      const grow = repeated && index === previous.count - 1 && index + repeated.length < info.max;
      return {
        ...previous,
        focus: index,
        count: grow ? previous.count + repeated.length : previous.count,
        values: grow ? [...previous.values, ...repeated.map(() => '')] : previous.values,
        results: grow ? [...previous.results, ...repeated.map(() => null)] : previous.results,
      };
    });
  };

  const activeDescription = state.count ? argumentDescription(model, focused) : '';

  return (
    <Dialog size="lg">
      <DialogHeader>
        <Trans message="Function arguments" />
      </DialogHeader>
      <DialogBody>
        <div className="mb-14">
          <div className="text-sm">
            <span className="font-semibold">{info.name}</span>
            <span className="text-muted">{args}</span>
          </div>
          {fn && <p className="mt-4 text-sm text-muted">{functionDescription(fn, trans)}</p>}
        </div>
        {state.count === 0 ? (
          <p className="rounded-xl bg-alt px-14 py-12 text-sm text-muted">
            <Trans message="This function has no arguments" />
          </p>
        ) : (
          <div className="docs-scrollbar -mx-4 overflow-y-auto px-4" style={{height: Math.min(5, repeated ? info.max : initial.count) * 46 + 4}}>
            {state.values.map((value, index) => {
              const type = argumentTypeAt(info.types, index);
              const result = shown(state.results[index]);
              return (
                <div key={index} className="grid grid-cols-[minmax(0,120px)_minmax(0,1fr)_minmax(0,170px)] items-center gap-12 py-4">
                  <span className={clsx('truncate text-sm', index < info.min ? 'font-semibold' : 'text-muted')}>{argumentName(model, index, fallbackName)}</span>
                  <TextField
                    size="sm"
                    inputRef={element => {
                      inputs.current[index] = element;
                    }}
                    aria-label={argumentName(model, index, fallbackName)}
                    value={value}
                    spellCheck={false}
                    onFocus={() => onFocus(index)}
                    onChange={event => update(index, event.target.value, false)}
                    onBlur={event => update(index, event.target.value, true)}
                    onKeyDown={event => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        close({ok: true});
                      }
                    }}
                    endAdornment={
                      <Tooltip label={<Trans message="Select data" />}>
                        <IconButton size="xs" aria-label={trans(message('Select data'))} onClick={() => close({pick: {...state, focus: index}})}>
                          <RangeSelectIcon />
                        </IconButton>
                      </Tooltip>
                    }
                  />
                  <span className="truncate text-sm">
                    {'= '}
                    {result ? result : <span className="font-semibold text-muted">{trans(TYPE_LABELS[type] ?? TYPE_LABELS[ARGUMENT_TYPE.any])}</span>}
                  </span>
                </div>
              );
            })}
          </div>
        )}
        <div className="mt-12 h-[56px] overflow-hidden rounded-xl bg-alt px-14 py-10 text-sm">
          {state.count > 0 && (
            <p className="line-clamp-2">
              <span className="font-semibold">{argumentName(model, focused, fallbackName)}: </span>
              <span className="text-muted">{activeDescription || trans(message('This argument has no description'))}</span>
            </p>
          )}
        </div>
        <div className="mt-12 flex items-center justify-between gap-12 text-sm">
          <span className="min-w-0 truncate">
            <span className="text-muted">
              <Trans message="Formula result" />:{' '}
            </span>
            {shown(state.formulaResult)}
          </span>
          {state.count > 0 && (
            <span className="min-w-0 truncate">
              <span className="text-muted">
                <Trans message="Function result" />:{' '}
              </span>
              {'= '}
              {shown(state.functionResult)}
            </span>
          )}
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" onClick={() => close({ok: true})}>
          <Trans message="OK" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

export async function runFunctionPicker(engine: EngineHandle) {
  const fn = await openEngineDialog<object, FormulaFunction>(engine, InsertFunctionDialog, {});
  if (fn) {
    pushRecentFunction(fn.name);
    void engine.client.call('asc_startWizard', fn.locale, false).catch(() => {});
  } else {
    void engine.client.call('asc_closeCellEditor', true).catch(() => {});
  }
}

export async function runFunctionWizard(engine: EngineHandle, info: WizardInfo) {
  let state = initialState(info);
  for (;;) {
    const result = await openEngineDialog<{info: WizardInfo; state: WizardState}, WizardResult>(engine, FunctionWizardDialog, {info, state});
    if (result && 'pick' in result) {
      state = result.pick;
      const index = state.focus;
      const picked = await pickRange({
        type: SELECTION_DIALOG.function,
        value: state.values[index] ?? '',
        title: message('Select data'),
        wizard: {values: argumentValues(state.values), index},
      });
      if (picked !== null) {
        const values = [...state.values];
        values[index] = picked;
        const response = await engine.client
          .host<ArgumentsResponse | null>('cellFormulaArguments', argumentValues(values), index, argumentTypeAt(info.types, index), info.origin, true)
          .catch(() => null);
        const results = [...state.results];
        if (response) results[index] = response.results[index] ?? null;
        state = {...state, values, results, functionResult: response?.functionResult ?? state.functionResult, formulaResult: response?.formulaResult ?? state.formulaResult};
      }
      continue;
    }
    void engine.client.call('asc_closeCellEditor', !result).catch(() => {});
    return;
  }
}
