import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import clsx from 'clsx';
import {ChevronDownIcon, FunctionIcon} from '@drime-docs/icons';
import {message, Trans, useTrans} from '../../../i18n';
import {TextField, Tooltip} from '../../../ui';
import {useEngine, useEngineValue} from '../../../engine/engine-context';
import {useEditorMode} from '../../../commands/command-context';
import {cmd, type MenuNode, sep} from '../../../commands/command';
import {deferred} from '../../../shell/deferred';
import {TOOL_CONTROL, TOOL_ICON, ToolDropdown} from '../../../shell/toolbar/toolbar-kit';
import {ToolSlide} from '../../../shell/toolbar/tool-slide';
import {MenuRows} from '../../../shell/menus/menu-rows';
import {OptionRow} from '../../../shell/menus/option-row';
import {useCellEditing} from '../cell-state';
import {usePhone, useShort} from '../../../shell/responsive';
import {FORMULA_BAR_HIDDEN} from '../view/view-state';
import {type DefinedName, useDefinedNames} from './defined-names';

export const FunctionPicker = deferred(() => import('./function-list').then(module => module.FunctionPicker), () => <div className="h-[400px] w-[248px]" />);

const STRIP_ROW = 42;
const SHORT_ROW = 36;
const STRIP_GAP = 6;

function NamesMenu({close}: {close: () => void}) {
  const engine = useEngine();
  const names = useDefinedNames('sheet');
  const seen = new Set<string>();
  const unique = names
    .filter(item => (seen.has(item.name) ? false : (seen.add(item.name), true)))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, {sensitivity: 'base'}));
  const nodes: MenuNode[] = [
    cmd('formula.define-name'),
    cmd('formula.named-ranges', {label: message('Manage named ranges')}),
    cmd('formula.paste-name'),
    ...(unique.length ? [sep] : []),
    ...unique.map(
      (item: DefinedName): MenuNode => ({
        type: 'custom',
        id: `name-${item.name}-${item.scope ?? 'book'}`,
        render: closeRow => (
          <OptionRow
            label={
              <span className="flex min-w-0 items-baseline gap-8">
                <span className="truncate">{item.name}</span>
                <span className="truncate text-xs text-muted">{item.ref}</span>
              </span>
            }
            dataValue={item.name}
            onSelect={() => {
              closeRow();
              void engine.client.host('cellGoTo', item.name).catch(() => {});
            }}
          />
        ),
      }),
    ),
  ];
  return (
    <div className="min-w-[220px] max-w-[320px]">
      <MenuRows nodes={nodes} close={close} />
    </div>
  );
}

function NameBox({phone, short}: {phone: boolean; short: boolean}) {
  const engine = useEngine();
  const {trans} = useTrans();
  const name = useEngineValue('asc_onSelectionNameChanged', args => String(args[0] ?? ''), '');
  const editing = useCellEditing();
  const viewing = useEditorMode() === 'view';
  const [draft, setDraft] = useState<string | null>(null);

  const commit = () => {
    const value = (draft ?? '').trim();
    setDraft(null);
    if (value && value !== name) void engine.client.host('cellGoTo', value).catch(() => {});
    engine.focus();
  };

  return (
    <div className="flex flex-shrink-0 items-center">
      <TextField
        size={short ? '2xs' : 'xs'}
        aria-label={trans(message('Name box'))}
        data-sheets-name-box
        className={clsx('flex-shrink-0', phone ? 'w-[64px]' : 'w-[88px]')}
        inputClassName="tabular-nums"
        spellCheck={false}
        autoComplete="off"
        disabled={editing}
        autoSelectText
        value={draft ?? name}
        onChange={event => setDraft(event.target.value)}
        onBlur={() => setDraft(null)}
        onKeyDown={event => {
          if (event.key === 'Enter') {
            event.preventDefault();
            commit();
          } else if (event.key === 'Escape') {
            event.preventDefault();
            setDraft(null);
            engine.focus();
          }
        }}
      />
      <ToolSlide show={!viewing && !phone}>
        <ToolDropdown label={<Trans message="Named ranges" />} trigger={null} name="sheets-names" disabled={editing} placement="bottom-start">
          {close => <NamesMenu close={close} />}
        </ToolDropdown>
      </ToolSlide>
    </div>
  );
}

function FunctionMenu({phone}: {phone: boolean}) {
  const viewing = useEditorMode() === 'view';
  return (
    <ToolSlide show={!viewing}>
      <ToolDropdown label={<Trans message="Insert function" />} name="sheets-functions" disabled={viewing} caret={!phone} trigger={<FunctionIcon size="sm" />}>
        {close => <FunctionPicker close={close} />}
      </ToolDropdown>
    </ToolSlide>
  );
}

function ExpandButton({onToggle, expanded}: {onToggle: () => void; expanded: boolean}) {
  const {trans} = useTrans();
  const label = expanded ? message('Collapse formula bar') : message('Expand formula bar');
  return (
    <Tooltip label={<Trans {...label} />} placement="bottom">
      <button
        type="button"
        aria-label={trans(label)}
        aria-expanded={expanded}
        data-sheets-expand
        className={clsx(TOOL_CONTROL, TOOL_ICON, 'h-30 hover:bg-hover')}
        onMouseDown={event => event.preventDefault()}
        onClick={onToggle}
      >
        <ChevronDownIcon size="xs" className={clsx('text-muted transition-transform', expanded && 'rotate-180')} />
      </button>
    </Tooltip>
  );
}

const STRIP_KEY = 'drime.sheets.formulaBar';
const DEFAULT_EXPANDED = STRIP_ROW + 22 * 3;
const COLLAPSE_SNAP = 8;
const MAX_SHARE = 0.6;

interface StripPreference {
  height: number;
  expanded: boolean;
}

function readStrip(): StripPreference {
  try {
    const stored = JSON.parse(localStorage.getItem(STRIP_KEY) ?? 'null') as Partial<StripPreference> | null;
    const height = Number(stored?.height);
    return {height: height > STRIP_ROW + COLLAPSE_SNAP ? height : DEFAULT_EXPANDED, expanded: !!stored?.expanded};
  } catch {
    return {height: DEFAULT_EXPANDED, expanded: false};
  }
}

function saveStrip(value: StripPreference) {
  try {
    localStorage.setItem(STRIP_KEY, JSON.stringify(value));
  } catch {}
}

function StripResizer({height, min, onResize, onDone}: {height: number; min: number; onResize: (height: number) => void; onDone: (height: number) => void}) {
  const {trans} = useTrans();
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{y: number; height: number; max: number; last: number} | null>(null);

  const finish = () => {
    const state = drag.current;
    drag.current = null;
    setDragging(false);
    if (state) onDone(state.last);
  };

  return (
    <>
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label={trans(message('Resize formula bar'))}
        data-sheets-strip-resizer
        className="group absolute left-0 right-0 z-20 flex h-8 cursor-row-resize items-center"
        style={{top: height - 4}}
        onPointerDown={event => {
          if (event.button !== 0) return;
          event.preventDefault();
          event.currentTarget.setPointerCapture(event.pointerId);
          const container = event.currentTarget.parentElement?.clientHeight ?? window.innerHeight;
          drag.current = {y: event.clientY, height, max: Math.max(min, Math.round(container * MAX_SHARE)), last: height};
          setDragging(true);
        }}
        onPointerMove={event => {
          const state = drag.current;
          if (!state) return;
          const next = Math.min(state.max, Math.max(min, Math.round(state.height + event.clientY - state.y)));
          if (next === state.last) return;
          state.last = next;
          onResize(next);
        }}
        onPointerUp={finish}
        onPointerCancel={finish}
        onLostPointerCapture={() => drag.current && finish()}
      >
        <span className={clsx('h-[2px] w-full bg-primary transition-opacity duration-150', dragging ? 'opacity-70' : 'opacity-0 group-hover:opacity-50')} />
      </div>
      {dragging && <div className="fixed inset-0 z-[70] cursor-row-resize" />}
    </>
  );
}

export function FormulaBar({ready}: {ready: boolean}) {
  const engine = useEngine();
  const startRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const [initial] = useState(readStrip);
  const chosen = useRef(initial.height);
  const phone = usePhone();
  const short = useShort();
  const row = short ? SHORT_ROW : STRIP_ROW;
  const [expanded, setExpanded] = useState(initial.expanded);
  const [size, setSize] = useState(initial.height);
  const height = expanded ? Math.max(size, row) : row;
  const hidden = useEngineValue(FORMULA_BAR_HIDDEN, args => !!args[0], false);

  useLayoutEffect(() => {
    if (!ready || hidden) return;
    const send = () => {
      const start = (startRef.current?.offsetWidth ?? 0) + STRIP_GAP * 2;
      const end = (endRef.current?.offsetWidth ?? 0) + STRIP_GAP * 2;
      void engine.client.host('cellStrip', {start, end, row}).catch(() => {});
    };
    send();
    const observer = new ResizeObserver(send);
    if (startRef.current) observer.observe(startRef.current);
    return () => observer.disconnect();
  }, [engine, ready, hidden, row]);

  useEffect(() => {
    if (ready && !hidden) void engine.client.host('cellStripHeight', height).catch(() => {});
  }, [engine, ready, hidden, height]);

  const settle = (next: number) => {
    const collapse = next <= row + COLLAPSE_SNAP;
    if (!collapse) {
      chosen.current = next;
      setSize(next);
    }
    setExpanded(!collapse);
    saveStrip({height: chosen.current, expanded: !collapse});
  };

  const toggle = () => {
    settle(expanded ? row : chosen.current);
    engine.focus();
  };

  if (hidden) return null;

  return (
    <>
      <div ref={startRef} data-sheets-formula-start data-engine-focus="release" className="absolute left-[6px] top-0 z-10 flex items-center gap-4" style={{height: row}}>
        <NameBox phone={phone} short={short} />
        <FunctionMenu phone={phone} />
      </div>
      <div ref={endRef} data-engine-focus="release" className="absolute right-[6px] top-0 z-10 flex items-center" style={{height: row}}>
        <ExpandButton expanded={expanded} onToggle={toggle} />
      </div>
      {ready && (
        <StripResizer
          height={height}
          min={row}
          onResize={next => {
            setExpanded(true);
            setSize(next);
          }}
          onDone={next => {
            settle(next);
            engine.focus();
          }}
        />
      )}
    </>
  );
}
