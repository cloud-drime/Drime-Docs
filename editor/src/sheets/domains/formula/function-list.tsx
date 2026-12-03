import {KeyboardEvent, useEffect, useMemo, useRef, useState} from 'react';
import clsx from 'clsx';
import {useVirtualizer} from '@tanstack/react-virtual';
import {message, Trans, useTrans} from '../../../i18n';
import {mergeRefs, SearchField, Tooltip, useScrollFade} from '../../../ui';
import {cmd, type MenuNode, sep} from '../../../commands/command';
import {useEngine, type EngineHandle} from '../../../engine/engine-context';
import {MENU_ROW, MenuRows} from '../../../shell/menus/menu-rows';
import {
  allFunctions,
  type FormulaCatalogue,
  type FormulaFunction,
  functionDescription,
  POP_UP,
  pushRecentFunction,
  searchFunctions,
  sortedGroups,
  useFormulaCatalogue,
  useRecentFunctions,
} from './catalogue';

const ROW_HEIGHT = 40;
const TOP_FUNCTIONS = 6;

function insertFunction(engine: EngineHandle, fn: FormulaFunction) {
  pushRecentFunction(fn.name);
  void engine.client.call('asc_insertInCell', fn.locale, POP_UP.func, false).catch(() => {});
}

function FunctionRow({fn, active, onPick}: {fn: FormulaFunction; active?: boolean; onPick: (fn: FormulaFunction) => void}) {
  const {trans} = useTrans();
  return (
    <Tooltip label={functionDescription(fn, trans)} placement="right" delay={250} offset={10}>
      <button
        type="button"
        role="menuitem"
        data-function={fn.name}
        className={clsx(MENU_ROW, active && 'bg-hover')}
        onMouseDown={event => event.preventDefault()}
        onClick={() => onPick(fn)}
      >
        <span className="min-w-0 flex-auto truncate">{fn.locale}</span>
      </button>
    </Tooltip>
  );
}

export function FunctionScrollList({
  functions,
  onPick,
  active = -1,
  height,
  className,
}: {
  functions: FormulaFunction[];
  onPick: (fn: FormulaFunction) => void;
  active?: number;
  height?: number;
  className?: string;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const fade = useScrollFade<HTMLDivElement>();
  const virtualizer = useVirtualizer({
    count: functions.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 8,
  });

  useEffect(() => {
    if (active >= 0) virtualizer.scrollToIndex(active, {align: 'auto'});
  }, [active, virtualizer]);

  return (
    <div
      ref={mergeRefs(scrollRef, fade)}
      data-function-list
      className={clsx('docs-scrollbar docs-scroll-fade overflow-y-auto', className)}
      style={height ? {height} : {maxHeight: 'calc(var(--docs-available-height, 70vh) - 12px)'}}
    >
      <div className="relative w-full" style={{height: virtualizer.getTotalSize()}}>
        {virtualizer.getVirtualItems().map(item => (
          <div key={item.key} className="absolute left-0 right-0 top-0" style={{transform: `translateY(${item.start}px)`}}>
            <FunctionRow fn={functions[item.index]} active={item.index === active} onPick={onPick} />
          </div>
        ))}
      </div>
    </div>
  );
}

function flyout(id: string, label: string | ReturnType<typeof message>, functions: FormulaFunction[], pick: (fn: FormulaFunction) => void): MenuNode {
  return {
    type: 'submenu',
    id: `formula-group-${id}`,
    label: typeof label === 'string' ? {message: label} : label,
    items: [
      {
        type: 'custom',
        id: `formula-list-${id}`,
        render: close => (
          <FunctionScrollList
            className="w-[240px]"
            functions={functions}
            onPick={fn => {
              close();
              pick(fn);
            }}
          />
        ),
      },
    ],
  };
}

function functionMenuNodes(catalogue: FormulaCatalogue | null, recent: string[], trans: (d: ReturnType<typeof message>) => string, pick: (fn: FormulaFunction) => void): MenuNode[] {
  if (!catalogue) return [cmd('formula.function-dialog')];
  const top = recent
    .map(name => catalogue.functions[name])
    .filter((fn): fn is FormulaFunction => !!fn)
    .slice(0, TOP_FUNCTIONS);
  return [
    ...top.map(
      (fn): MenuNode => ({
        type: 'custom',
        id: `formula-top-${fn.name}`,
        render: close => (
          <FunctionRow
            fn={fn}
            onPick={picked => {
              close();
              pick(picked);
            }}
          />
        ),
      }),
    ),
    sep,
    flyout('all', message('All'), allFunctions(catalogue), pick),
    ...sortedGroups(catalogue, trans).map(group => flyout(group.id, group.label, group.functions, pick)),
    sep,
    cmd('formula.function-dialog', {label: message('More functions…'), icon: false}),
  ];
}

export function FunctionMenuContent({close}: {close: () => void}) {
  const engine = useEngine();
  const catalogue = useFormulaCatalogue();
  const recent = useRecentFunctions();
  const {trans} = useTrans();
  const nodes = useMemo(() => functionMenuNodes(catalogue, recent, trans, fn => insertFunction(engine, fn)), [catalogue, recent, trans, engine]);
  return (
    <div className="min-w-[240px]">
      <MenuRows nodes={nodes} close={close} plain />
    </div>
  );
}

export function FunctionPicker({close}: {close: () => void}) {
  const engine = useEngine();
  const catalogue = useFormulaCatalogue();
  const {trans} = useTrans();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const results = useMemo(() => (catalogue ? searchFunctions(catalogue, query) : []), [catalogue, query]);
  const searching = query.trim().length > 0;

  useEffect(() => setActive(0), [query]);

  const pick = (fn: FormulaFunction) => {
    close();
    insertFunction(engine, fn);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    event.stopPropagation();
    if (!searching) {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        (event.currentTarget.closest('[role="menu"]')?.querySelector('[data-function-menu] button:not(:disabled)') as HTMLElement | null)?.focus();
      }
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (results.length) setActive(index => (index + (event.key === 'ArrowDown' ? 1 : results.length - 1)) % results.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const fn = results[active];
      if (fn) pick(fn);
    }
  };

  return (
    <div className="w-[248px]">
      <SearchField value={query} onChange={setQuery} placeholder={trans(message('Find function'))} autoFocus onKeyDown={onKeyDown} className="mb-5" />
      {searching ? (
        results.length ? (
          <FunctionScrollList functions={results} active={active} onPick={pick} className="max-h-[360px]" height={Math.min(results.length * ROW_HEIGHT, 360)} />
        ) : (
          <div className="px-10 py-12 text-sm text-muted">
            <Trans message="No function found" />
          </div>
        )
      ) : (
        <div data-function-menu>
          <FunctionMenuContent close={close} />
        </div>
      )}
    </div>
  );
}
