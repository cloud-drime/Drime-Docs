import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import clsx from 'clsx';
import {ChevronDownIcon, ChevronUpIcon} from '@drime-docs/icons';
import {message, Trans, useTrans} from '../../../i18n';
import {Button, Checkbox, IconButton, Option, type PrimitiveValue, SearchField, Select, TextField, toast, Tooltip} from '../../../ui';
import {useEngine, useEngineValue} from '../../../engine/engine-context';
import {useEditorMode} from '../../../commands/command-context';
import {PanelHeader} from '../../../shell/panels/panel-header';

type Scope = 'Sheet' | 'Workbook' | 'Range';

interface FindOptions {
  matchCase: boolean;
  wholeCell: boolean;
  scope: Scope;
  range: string;
  byRows: boolean;
  lookIn: 'values' | 'formulas';
}

interface ResultRow {
  id: number;
  sheet: string;
  cell: string;
  value: string;
}

const DEFAULTS: FindOptions = {matchCase: false, wholeCell: false, scope: 'Sheet', range: '', byRows: true, lookIn: 'values'};

export function FindPanel() {
  const engine = useEngine();
  const {trans} = useTrans();
  const editable = useEditorMode() !== 'view';
  const [text, setText] = useState('');
  const [replace, setReplace] = useState('');
  const [options, setOptions] = useState<FindOptions>(DEFAULTS);
  const [count, setCount] = useState<number | null>(null);
  const [rows, setRows] = useState<ResultRow[]>([]);
  const timer = useRef(0);
  const current = useEngineValue('asc_onSetSearchCurrent', args => (typeof args[0] === 'number' ? (args[0] as number) : -1), -1);

  const request = useCallback(
    (forward = true, recalc = false) => ({text, forward, recalc, around: true, ...options, range: options.scope === 'Range' ? options.range : undefined}),
    [text, options],
  );

  const find = useCallback(
    async (forward = true, recalc = true) => {
      if (!text) {
        setCount(null);
        setRows([]);
        await engine.client.host('cellFind', {text: ''});
        return;
      }
      const found = await engine.client.host<number>('cellFind', request(forward, recalc));
      setCount(found);
      if (!found) setRows([]);
      await engine.client.host('cellFindHighlight', true);
    },
    [engine, request, text],
  );

  useEffect(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void find(true, true), 250);
    return () => window.clearTimeout(timer.current);
  }, [find]);

  useEffect(() => {
    const offStart = engine.store.subscribe('asc_onStartTextAroundSearch', () => setRows([]));
    const offPack = engine.store.subscribe('asc_onGetTextAroundSearchPack', () => {
      const pack = (engine.store.get('asc_onGetTextAroundSearchPack')?.[0] as unknown[][] | undefined) ?? [];
      setRows(existing => [...existing, ...pack.slice(0, 300 - existing.length).map(row => ({id: Number(row[0]), sheet: String(row[1] ?? ''), cell: String(row[3] ?? ''), value: String(row[4] ?? '')}))]);
    });
    const offRemove = engine.store.subscribe('asc_onRemoveTextAroundSearch', () => {
      const ids = (engine.store.get('asc_onRemoveTextAroundSearch')?.[0] as number[] | undefined) ?? [];
      setRows(existing => existing.filter(row => !ids.includes(row.id)));
    });
    const offReplaced = engine.store.subscribe('cell:replaced', () => {
      const result = engine.store.get('cell:replaced')?.[0] as {found: number; replaced: number} | undefined;
      if (result && result.found > 1) toast(message(':replaced of :found matches replaced.', {values: {replaced: result.replaced, found: result.found}}));
    });
    return () => {
      offStart();
      offPack();
      offRemove();
      offReplaced();
      void engine.client.host('cellFindHighlight', false);
    };
  }, [engine]);

  const runReplace = async (all: boolean) => {
    if (!text) return;
    await engine.client.host('cellReplace', {...request(true), replace, all});
    await find(true, true);
  };

  const set = <K extends keyof FindOptions>(key: K, value: FindOptions[K]) => setOptions(existing => ({...existing, [key]: value}));

  const counter = useMemo(() => {
    if (count === null) return null;
    if (!count) return <Trans message="No results" />;
    if (count === 1 && current < 0) return <Trans message="1 result" />;
    return current >= 0 ? <Trans message=":current of :total" values={{current: current + 1, total: count}} /> : <Trans message=":total results" values={{total: count}} />;
  }, [count, current]);

  return (
    <>
      <PanelHeader title={<Trans message="Find and replace" />} />
      <div className="flex flex-col gap-12 px-18 py-14">
        <SearchField
          autoFocus
          value={text}
          placeholder={trans(message('Find'))}
          onChange={setText}
          onKeyDown={event => {
            if (event.key === 'Enter') {
              event.preventDefault();
              void find(!event.shiftKey, false);
            }
          }}
        />
        <div className="flex h-24 items-center gap-6 text-xs text-muted">
          <span className="min-w-0 flex-auto">{counter}</span>
          <Tooltip label={<Trans message="Previous" />}>
            <IconButton size="xs" aria-label={trans(message('Previous'))} disabled={!count} onClick={() => void find(false, false)}>
              <ChevronUpIcon size="sm" />
            </IconButton>
          </Tooltip>
          <Tooltip label={<Trans message="Next" />}>
            <IconButton size="xs" aria-label={trans(message('Next'))} disabled={!count} onClick={() => void find(true, false)}>
              <ChevronDownIcon size="sm" />
            </IconButton>
          </Tooltip>
        </div>
        <TextField label={<Trans message="Replace with" />} value={replace} disabled={!editable} onChange={event => setReplace(event.target.value)} />
        <div className="flex gap-8">
          <Button variant="outline" size="sm" className="flex-1" disabled={!editable || !count} onClick={() => void runReplace(false)}>
            <Trans message="Replace" />
          </Button>
          <Button variant="outline" size="sm" className="flex-1" disabled={!editable || !count} onClick={() => void runReplace(true)}>
            <Trans message="Replace all" />
          </Button>
        </div>

        <div className="mt-4 flex flex-col gap-8">
          <Checkbox checked={options.matchCase} onChange={event => set('matchCase', event.target.checked)}>
            <Trans message="Match case" />
          </Checkbox>
          <Checkbox checked={options.wholeCell} onChange={event => set('wholeCell', event.target.checked)}>
            <Trans message="Match entire cell contents" />
          </Checkbox>
        </div>
        <Select label={<Trans message="Search in" />} selectedValue={options.scope} onSelectionChange={(next: PrimitiveValue) => set('scope', next as Scope)}>
          <Option value="Sheet">
            <Trans message="This sheet" />
          </Option>
          <Option value="Workbook">
            <Trans message="All sheets" />
          </Option>
          <Option value="Range">
            <Trans message="Specific range" />
          </Option>
        </Select>
        {options.scope === 'Range' && <TextField aria-label={trans(message('Range'))} placeholder="A1:D20" value={options.range} onChange={event => set('range', event.target.value)} />}
        <div className="grid grid-cols-2 gap-8">
          <Select label={<Trans message="Search" />} selectedValue={options.byRows ? 'rows' : 'columns'} onSelectionChange={(next: PrimitiveValue) => set('byRows', next === 'rows')}>
            <Option value="rows">
              <Trans message="By rows" />
            </Option>
            <Option value="columns">
              <Trans message="By columns" />
            </Option>
          </Select>
          <Select label={<Trans message="Look in" />} selectedValue={options.lookIn} onSelectionChange={(next: PrimitiveValue) => set('lookIn', next as FindOptions['lookIn'])}>
            <Option value="values">
              <Trans message="Values" />
            </Option>
            <Option value="formulas">
              <Trans message="Formulas" />
            </Option>
          </Select>
        </div>
      </div>
      {rows.length > 0 && (
        <ul className="flex flex-col gap-2 border-t border-divider px-10 py-10">
          {rows.map((row, index) => (
            <li key={row.id}>
              <button
                type="button"
                className={clsx('flex w-full items-baseline gap-10 rounded-lg px-8 py-6 text-left text-sm hover:bg-hover', index === current && 'bg-selected')}
                onClick={() => void engine.client.call('asc_SelectSearchElement', row.id)}
              >
                <span className="w-[72px] flex-shrink-0 truncate text-xs text-muted">
                  {options.scope === 'Workbook' ? `${row.sheet}!` : ''}
                  {row.cell}
                </span>
                <span className="min-w-0 flex-auto truncate text-main">{row.value}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
