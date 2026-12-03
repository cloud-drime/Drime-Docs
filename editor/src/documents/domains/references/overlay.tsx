import React, {ChangeEvent, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import clsx from 'clsx';
import {ChevronLeftIcon, ChevronRightIcon} from '@drime-docs/icons';
import {message, Trans, useLocale, useTrans} from '../../../i18n';
import {MENU_PANEL_PADDING, MENU_PANEL_RADIUS, MENU_ROW_RADIUS} from '../../../ui';
import {useCommandRunner} from '../../../commands/command-context';
import {type EngineHandle, useEngine, useEngineValue} from '../../../engine/engine-context';
import {PlainControl, SdtLock, SdtType} from './asc';
import {TocBar} from './toc-bar';

interface ControlAction {
  type: number;
  button: number;
  x: number;
  y: number;
  control: PlainControl | null;
}

const ROW = clsx('flex h-40 w-full items-center px-10 text-left text-sm text-main outline-none whitespace-nowrap hover:bg-hover focus-visible:bg-hover', MENU_ROW_RADIUS);
const MENU_MARGIN = 8;
const TOC_PLACEHOLDER = message('There are no headings in the document. Apply a heading style to the text so that it appears in the table of contents.');
const TOC_OUTSIDE = message("The document's headings use levels this table of contents doesn't show. Include all levels to list them.");

function framePoint(engine: EngineHandle, x: number, y: number) {
  const box = engine.frame()?.getBoundingClientRect();
  return {x: x + (box?.left ?? 0), y: y + (box?.top ?? 0)};
}

function ActionSurface({x, y, children, onDismiss}: {x: number; y: number; children: React.ReactNode; onDismiss: () => void}) {
  const engine = useEngine();
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{left: number; top: number} | null>(null);
  const point = useMemo(() => framePoint(engine, x, y), [engine, x, y]);

  useLayoutEffect(() => {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return;
    setPosition({
      left: Math.max(MENU_MARGIN, Math.min(point.x, window.innerWidth - box.width - MENU_MARGIN)),
      top: Math.max(MENU_MARGIN, Math.min(point.y, window.innerHeight - box.height - MENU_MARGIN)),
    });
  }, [point]);

  useEffect(() => {
    const onPointer = (event: Event) => {
      if (!ref.current?.contains(event.target as Node)) onDismiss();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onDismiss();
    };
    document.addEventListener('pointerdown', onPointer, true);
    window.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onPointer, true);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [onDismiss]);

  return createPortal(
    <div
      ref={ref}
      role="menu"
      data-state={position ? 'open' : undefined}
      className={clsx('docs-panel z-popover docs-scrollbar fixed max-h-[320px] min-w-[180px] overflow-y-auto border border-divider bg-paper shadow-xl', MENU_PANEL_RADIUS, MENU_PANEL_PADDING)}
      style={{left: position?.left ?? 0, top: position?.top ?? 0, visibility: position ? undefined : 'hidden'}}
    >
      {children}
    </div>,
    document.body,
  );
}

function ListAction({action, onDone}: {action: ControlAction; onDone: () => void}) {
  const engine = useEngine();
  const control = action.control!;
  const form = control.form;
  const items = control.list ?? [];
  const withPlaceholder = !!form && (!form.required || items.length < 1);
  const rows = form ? items.filter(item => item.value !== '') : items;

  const select = (value: string) => {
    void engine.client.host('refsControlSelectItem', value, control.id);
    onDone();
  };

  return (
    <>
      {withPlaceholder && (
        <button type="button" role="menuitem" className={clsx(ROW, 'text-muted')} onClick={() => select('')}>
          {control.placeholder.trim() || <Trans message="Empty" />}
        </button>
      )}
      {rows.map(item => (
        <button key={item.value} type="button" role="menuitem" className={ROW} onClick={() => select(item.value)}>
          {item.name}
        </button>
      ))}
      {!form && rows.length < 1 && (
        <div className="px-10 py-8 text-sm text-muted">
          <Trans message="Empty" />
        </div>
      )}
    </>
  );
}

function ImageAction({onDone}: {onDone: () => void}) {
  const engine = useEngine();
  const inputRef = useRef<HTMLInputElement>(null);

  const onFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return onDone();
    const reader = new FileReader();
    reader.onload = () => {
      void engine.client.host('refsControlSetImage', String(reader.result));
      onDone();
    };
    reader.readAsDataURL(file);
  };

  return (
    <>
      <button type="button" role="menuitem" className={ROW} onClick={() => inputRef.current?.click()}>
        <Trans message="From file" />
      </button>
      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={onFile} />
    </>
  );
}

function DateAction({action, onDone}: {action: ControlAction; onDone: () => void}) {
  const engine = useEngine();
  const {trans} = useTrans();
  const localeCode = useLocale();
  const initial = useMemo(() => new Date(action.control?.date?.fullDate ?? Date.now()), [action.control]);
  const [month, setMonth] = useState(() => new Date(initial.getFullYear(), initial.getMonth(), 1));

  const days = useMemo(() => {
    const offset = (month.getDay() + 6) % 7;
    return Array.from({length: 42}, (_, index) => new Date(month.getFullYear(), month.getMonth(), index - offset + 1));
  }, [month]);

  const locale = localeCode || 'en';
  const title = month.toLocaleDateString(locale, {month: 'long', year: 'numeric'});
  const weekdays = days.slice(0, 7).map(day => day.toLocaleDateString(locale, {weekday: 'narrow'}));
  const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  const shift = (delta: number) => setMonth(current => new Date(current.getFullYear(), current.getMonth() + delta, 1));

  return (
    <div className="w-[252px] p-4">
      <div className="mb-4 flex items-center justify-between">
        <button type="button" aria-label={trans(message('Previous month'))} className="rounded-lg p-4 hover:bg-hover" onClick={() => shift(-1)}>
          <ChevronLeftIcon size={18} />
        </button>
        <span className="text-sm font-medium">{title}</span>
        <button type="button" aria-label={trans(message('Next month'))} className="rounded-lg p-4 hover:bg-hover" onClick={() => shift(1)}>
          <ChevronRightIcon size={18} />
        </button>
      </div>
      <div className="grid grid-cols-7 text-center text-xs text-muted">
        {weekdays.map((day, index) => (
          <span key={index} className="py-4">
            {day}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map(day => (
          <button
            key={day.getTime()}
            type="button"
            className={clsx(
              'h-[34px] rounded-lg text-sm',
              sameDay(day, initial) ? 'bg-selected' : 'hover:bg-hover',
              day.getMonth() !== month.getMonth() && 'text-muted',
            )}
            onClick={() => {
              void engine.client.host('refsControlSelectDate', day.getTime());
              onDone();
            }}
          >
            {day.getDate()}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ReferencesOverlay() {
  const engine = useEngine();
  const run = useCommandRunner();
  const {trans} = useTrans();
  const action = useEngineValue('docs:refs:control-action', args => args[0] as ControlAction | null, null);
  const [dismissed, setDismissed] = useState<ControlAction | null>(null);

  useEffect(
    () =>
      engine.store.subscribe('asc_onDialogAddHyperlink', () => {
        run('references.hyperlink');
      }),
    [engine, run],
  );

  useEffect(() => {
    const send = () => void engine.client.host('refsTocPlaceholder', trans(TOC_PLACEHOLDER), trans(TOC_OUTSIDE)).catch(() => {});
    send();
    return engine.client.onLifecycle(message => {
      if (message.type === 'loaded' || message.type === 'ready') send();
    });
  }, [engine, trans]);

  const current = action && action !== dismissed ? action : null;
  const close = () => {
    setDismissed(action);
    void engine.client.host('refsUncheckControlButtons').catch(() => {});
  };

  const control = current?.control;
  const contentLocked = control?.lock === SdtLock.SdtContentLocked || control?.lock === SdtLock.ContentLocked;

  let body: React.ReactNode = null;
  if (current) {
    if ((current.type === SdtType.ComboBox || current.type === SdtType.DropDownList) && control) {
      body = <ListAction action={current} onDone={close} />;
    } else if (current.type === SdtType.DateTime && control) {
      body = <DateAction action={current} onDone={close} />;
    } else if ((current.type === SdtType.Picture || current.type === SdtType.Signature) && !contentLocked) {
      body = <ImageAction onDone={close} />;
    }
  }

  return (
    <>
      {current && body && (
        <ActionSurface x={current.x} y={current.y} onDismiss={close}>
          {body}
        </ActionSurface>
      )}
      <TocBar hidden={!!body} />
    </>
  );
}

