import {ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import clsx from 'clsx';
import {FunctionIcon, NamedRangeIcon, TableIcon, WarningIcon} from '@drime-docs/icons';
import {message, type MessageDescriptor, Trans, useTrans} from '../../../i18n';
import {MENU_PANEL_RADIUS, MENU_PANEL_SURFACE, MENU_ROW_RADIUS, useAnchoredPanel} from '../../../ui';
import {useEngine, useEngineValue, type EngineHandle} from '../../../engine/engine-context';
import {useCellEditing} from '../cell-state';
import {functionArgs, functionDescription, POP_UP, useFormulaCatalogue} from './catalogue';
import {useFormulaPreferences} from './preferences';
import {argumentDescription, argumentModel, type ArgumentTypes, hintArguments} from './signature';

interface Anchor {
  x: number;
  y: number;
  top: number;
  bar: boolean;
}

interface CompleteItem {
  name: string;
  type: number;
  origin: string;
  label?: string;
}

interface CompleteState {
  seq: number;
  items: CompleteItem[];
  active: number;
  anchor: Anchor | null;
}

interface HintState {
  seq: number;
  name: string;
  locale: string;
  min: number;
  max: number;
  types: ArgumentTypes | null;
  active: number;
  count: number;
  anchor: Anchor | null;
}

interface ErrorState {
  seq: number;
  code: string;
  ref: string;
  rect: {x: number; y: number; w: number; h: number};
}

const TABLE_HINTS: Record<number, MessageDescriptor> = {
  7: message('Only this row of the column'),
  8: message('The whole table or column, with headers, data and totals'),
  9: message('The data cells of the table or column'),
  10: message('The column headers of the table or column'),
  11: message('The total row of the table or column'),
};

const ERRORS: Record<string, {title: MessageDescriptor; body: MessageDescriptor}> = {
  '#DIV/0!': {title: message('Division by zero'), body: message('The formula divides by zero or by an empty cell.')},
  '#VALUE!': {title: message('Wrong type of value'), body: message('A value in the formula is not the type the function expects, for example text where a number is needed.')},
  '#REF!': {title: message('Invalid reference'), body: message('The formula refers to cells that no longer exist, often after rows, columns or sheets were deleted.')},
  '#NAME?': {title: message('Unknown name'), body: message('The formula uses a function or a named range that does not exist. Check the spelling.')},
  '#N/A': {title: message('Value not available'), body: message('A lookup did not find the value it was looking for.')},
  '#NUM!': {title: message('Invalid number'), body: message('A number in the formula is not valid, or the result is too large or too small to show.')},
  '#NULL!': {title: message('Empty intersection'), body: message('The ranges in the formula do not intersect. Separate ranges with the argument separator instead of a space.')},
  '#SPILL!': {title: message('Result blocked'), body: message('The result needs more cells, but some of them are not empty.')},
  '#CALC!': {title: message('Calculation error'), body: message('The formula returned something that cannot be calculated, such as an empty array.')},
  '#GETTING_DATA': {title: message('Loading'), body: message('The value is still being calculated.')},
};

const GENERIC_ERROR = {title: message('Formula error'), body: message('The formula in this cell returns an error.')};

function frameRect(engine: EngineHandle) {
  return engine.frame()?.getBoundingClientRect() ?? new DOMRect();
}

function useVirtualAnchor(engine: EngineHandle, rect: {x: number; y: number; w: number; h: number} | null, placement: 'bottom-start' | 'right-start') {
  const panel = useAnchoredPanel({
    placement,
    fallbackPlacements: placement === 'bottom-start' ? ['top-start'] : ['left-start', 'bottom-start'],
    offset: placement === 'bottom-start' ? 4 : 8,
  });
  const {refs} = panel;
  useLayoutEffect(() => {
    if (!rect) return;
    refs.setReference({
      getBoundingClientRect: () => {
        const frame = frameRect(engine);
        return new DOMRect(frame.left + rect.x, frame.top + rect.y, rect.w, rect.h);
      },
    });
  }, [engine, refs, rect]);
  return panel;
}

function itemIcon(item: CompleteItem): ReactNode {
  if (item.type === POP_UP.func) return <FunctionIcon size="sm" className="text-muted" />;
  if (item.type === POP_UP.range) return <NamedRangeIcon size="sm" className="text-muted" />;
  if (item.type === POP_UP.table) return <TableIcon size="sm" className="text-muted" />;
  return null;
}

function SuggestionList({complete}: {complete: CompleteState}) {
  const engine = useEngine();
  const catalogue = useFormulaCatalogue();
  const {trans} = useTrans();
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${complete.active}"]`)?.scrollIntoView({block: 'nearest'});
  }, [complete.active, complete.seq]);

  return (
    <div ref={listRef} role="listbox" data-formula-complete className={clsx('docs-scrollbar max-h-[264px] w-[360px] overflow-y-auto p-5', MENU_PANEL_SURFACE, MENU_PANEL_RADIUS)}>
      {complete.items.map((item, index) => {
        const fn = item.type === POP_UP.func ? catalogue?.functions[item.origin] : undefined;
        const detail = fn ? functionDescription(fn, trans) : item.label || (TABLE_HINTS[item.type] ? trans(TABLE_HINTS[item.type]) : '');
        return (
          <button
            key={`${item.type}-${item.name}`}
            type="button"
            role="option"
            data-index={index}
            aria-selected={index === complete.active}
            className={clsx('flex h-36 w-full items-center gap-10 px-8 text-left text-sm outline-none', MENU_ROW_RADIUS, index === complete.active ? 'bg-hover' : 'hover:bg-hover')}
            onMouseDown={event => event.preventDefault()}
            onClick={() => void engine.client.host('cellFormulaComplete', index).catch(() => {})}
          >
            <span className="flex h-20 w-20 flex-shrink-0 items-center justify-center">{itemIcon(item)}</span>
            <span className="flex-shrink-0 font-medium">{item.type === 6 ? `(...) ${item.name}` : item.name}</span>
            {detail && <span className="min-w-0 flex-auto truncate text-xs text-muted">{detail}</span>}
          </button>
        );
      })}
    </div>
  );
}

function SignatureHint({hint}: {hint: HintState}) {
  const catalogue = useFormulaCatalogue();
  const {trans} = useTrans();
  const fn = catalogue?.functions[hint.name];
  const separator = catalogue?.separator ?? ',';
  const signature = useMemo(() => {
    if (!fn) return null;
    const args = functionArgs(fn, separator);
    if (!hint.types || !hint.count) return {labels: null as string[] | null, args, model: null};
    const model = argumentModel(args, separator, hint.types, hint.min, hint.max, fn.argDescriptions);
    const fallback = (n: number | null) => trans(n === null ? message('Argument') : message('Argument :n', {values: {n}}));
    const {labels, more} = hintArguments(model, hint.types, hint.count, fallback);
    return {labels: more ? [...labels, '...'] : labels, args, model};
  }, [fn, separator, hint, trans]);
  if (!fn || !signature) return null;
  const activeIndex = hint.active - 1;
  const argNote = signature.model && activeIndex >= 0 ? argumentDescription(signature.model, activeIndex) : '';
  return (
    <div data-formula-hint className={clsx('w-max max-w-[420px] px-12 py-8', MENU_PANEL_SURFACE, MENU_PANEL_RADIUS)}>
      <div className="text-sm">
        <span className={clsx(hint.active === 0 ? 'font-semibold text-main' : 'text-main')}>{hint.locale}</span>
        {signature.labels ? (
          <span className="text-muted">
            (
            {signature.labels.map((label, index) => (
              <span key={index}>
                {index > 0 && `${separator} `}
                <span className={clsx(index === activeIndex && 'rounded-[4px] bg-primary/15 px-2 font-semibold text-main')}>{label}</span>
              </span>
            ))}
            )
          </span>
        ) : (
          <span className="text-muted">{signature.args}</span>
        )}
      </div>
      <p className="mt-2 text-xs text-muted">{argNote || functionDescription(fn, trans)}</p>
    </div>
  );
}

function CompletionOverlay() {
  const engine = useEngine();
  const editing = useCellEditing();
  const complete = useEngineValue('cell:formula-complete', args => (args[0] as CompleteState) ?? null, null);
  const hints = useFormulaPreferences().hints;
  const hint = useEngineValue('cell:formula-hint', args => (hints ? ((args[0] as HintState) ?? null) : null), null);
  const anchor = complete?.anchor ?? hint?.anchor ?? null;
  const rect = useMemo(() => (anchor ? {x: anchor.x, y: anchor.top, w: 0, h: Math.max(0, anchor.y - anchor.top)} : null), [anchor]);
  const {refs, floatingStyles, isPositioned} = useVirtualAnchor(engine, rect, 'bottom-start');
  if (!editing || !rect || (!complete && !hint)) return null;
  return createPortal(
    <div
      ref={refs.setFloating}
      data-formula-popups
      className="docs-floating z-popover flex flex-col items-start gap-4 text-main"
      style={{...floatingStyles, visibility: isPositioned ? undefined : 'hidden'}}
    >
      {hint && <SignatureHint hint={hint} />}
      {complete && <SuggestionList complete={complete} />}
    </div>,
    document.body,
  );
}

const ERROR_DELAY = 220;

function ErrorCard() {
  const engine = useEngine();
  const error = useEngineValue('cell:formula-error', args => (args[0] as ErrorState) ?? null, null);
  const [shown, setShown] = useState<ErrorState | null>(null);

  useEffect(() => {
    if (!error) {
      setShown(null);
      return;
    }
    const timer = window.setTimeout(() => setShown(error), ERROR_DELAY);
    return () => window.clearTimeout(timer);
  }, [error]);

  const rect = useMemo(() => (shown ? {x: shown.rect.x, y: shown.rect.y, w: shown.rect.w, h: shown.rect.h} : null), [shown]);
  const {refs, floatingStyles, isPositioned} = useVirtualAnchor(engine, rect, 'right-start');
  if (!shown) return null;
  const text = ERRORS[shown.code] ?? GENERIC_ERROR;
  return createPortal(
    <div
      ref={refs.setFloating}
      role="tooltip"
      data-formula-error-card
      className={clsx('docs-floating pointer-events-none z-tooltip w-[280px] p-14 text-main', MENU_PANEL_SURFACE, MENU_PANEL_RADIUS)}
      style={{...floatingStyles, visibility: isPositioned ? undefined : 'hidden'}}
    >
      <div className="flex items-center gap-8">
        <WarningIcon size="sm" className="flex-shrink-0 text-danger" />
        <span className="min-w-0 flex-auto truncate text-sm font-semibold">
          <Trans {...text.title} />
        </span>
        <span className="flex-shrink-0 rounded-md bg-danger/10 px-6 py-1 text-xs font-medium text-danger">{shown.code}</span>
      </div>
      <p className="mt-6 text-sm text-muted">
        <Trans {...text.body} />
      </p>
      <p className="mt-8 text-xs text-muted">
        <Trans message="Cell :cell" values={{cell: shown.ref}} />
      </p>
    </div>,
    document.body,
  );
}

export function FormulaPopups() {
  return (
    <>
      <CompletionOverlay />
      <ErrorCard />
    </>
  );
}
