import {type PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState} from 'react';
import clsx from 'clsx';
import {ChevronUpIcon, HideIcon, ListIcon} from '@drime-docs/icons';
import {message, Trans, useTrans} from '../../../i18n';
import {DialogTrigger, TextField, toast} from '../../../ui';
import type {MenuNode} from '../../../commands/command';
import {useCommand, useCommandRunner, useEditorMode} from '../../../commands/command-context';
import {useEngine} from '../../../engine/engine-context';
import {ToolButton, ToolDropdown} from '../../../shell/toolbar/toolbar-kit';
import {OfficePopoverSurface} from '../../../shell/toolbar/office-popover-surface';
import {ToolSlide} from '../../../shell/toolbar/tool-slide';
import {OptionRow} from '../../../shell/menus/option-row';
import {MenuRows} from '../../../shell/menus/menu-rows';
import {RENAMING, SheetIndexContext, type SheetTab, useCommentCounts, useRenaming, useSheetList} from './sheet-state';
import {matches, useShort} from '../../../shell/responsive';

const DRAG_THRESHOLD = 5;
const SETTLE_MS = 600;
const FADE = 24;

function withSheet(nodes: MenuNode[], index: number): MenuNode[] {
  return nodes.map(node => {
    if (node.type === 'command') return {...node, value: node.value ?? index};
    if (node.type === 'submenu') return {...node, items: withSheet(node.items, index)};
    return node;
  });
}

function fadeMask({start, end}: {start: boolean; end: boolean}) {
  if (!start && !end) return undefined;
  const mask = `linear-gradient(to right, ${start ? 'transparent' : '#000'}, #000 ${start ? FADE : 0}px, #000 calc(100% - ${end ? FADE : 0}px), ${end ? 'transparent' : '#000'})`;
  return {maskImage: mask, WebkitMaskImage: mask};
}

function Swatch({color}: {color: string | null}) {
  return <span className="block h-10 w-10 rounded-full" style={{background: color ?? 'transparent'}} />;
}

function AllSheetsMenu({sheets, active}: {sheets: SheetTab[]; active: number}) {
  const run = useCommandRunner();
  return (
    <ToolDropdown label={<Trans message="All sheets" />} caret={false} placement="top-start" width={240} trigger={<ListIcon size="sm" />} name="sheets-all">
      {close => (
        <div role="menu" className="flex flex-col" data-sheets-all>
          {sheets.map(sheet => (
            <OptionRow
              key={sheet.index}
              dataValue={String(sheet.index)}
              icon={<Swatch color={sheet.color} />}
              label={
                <span className={clsx('flex items-center gap-8', sheet.hidden && 'text-muted')}>
                  <span className="truncate">{sheet.name}</span>
                  {sheet.hidden && <HideIcon size="xs" className="flex-shrink-0" />}
                </span>
              }
              checked={sheet.index === active}
              onSelect={() => {
                close();
                run(sheet.hidden ? 'tabs.unhide' : 'tabs.show-sheet', sheet.index);
              }}
            />
          ))}
        </div>
      )}
    </ToolDropdown>
  );
}

function TabMenu({sheet, nodes}: {sheet: SheetTab; nodes: MenuNode[]}) {
  const items = useMemo(() => withSheet(nodes, sheet.index), [nodes, sheet.index]);
  const engine = useEngine();
  const {trans} = useTrans();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const viewing = useEditorMode() === 'view';
  if (!items.length) return null;
  const close = () => setOpen(false);
  return (
    <ToolSlide show={!viewing}>
      <SheetIndexContext.Provider value={sheet.index}>
        <DialogTrigger
          type="popover"
          placement="top-start"
          offset={6}
          isOpen={open}
          onOpenChange={setOpen}
          onClose={() => engine.restoreFocus()}
          triggerRef={triggerRef}
          moveFocusToDialog={false}
          returnFocusToTrigger={false}
        >
          <button
            ref={triggerRef}
            type="button"
            aria-label={trans(message('Sheet actions'))}
            aria-expanded={open}
            data-tool-menu="sheets-tab-menu"
            className={clsx('docs-press flex h-20 w-20 flex-shrink-0 items-center justify-center rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary/40', open ? 'bg-fg-base/8 text-main' : 'text-muted hover:bg-fg-base/8 hover:text-main')}
            onMouseDown={event => event.preventDefault()}
            onClick={() => setOpen(value => !value)}
          >
            <ChevronUpIcon size="xs" />
          </button>
          <OfficePopoverSurface minWidth={300}>
            <SheetIndexContext.Provider value={sheet.index}>
              <MenuRows nodes={items} close={close} />
            </SheetIndexContext.Provider>
          </OfficePopoverSurface>
        </DialogTrigger>
      </SheetIndexContext.Provider>
    </ToolSlide>
  );
}

const NAME_ERRORS = {
  invalid: message('A sheet name cannot be empty, longer than 31 characters, contain \\ / * ? [ ] : or start or end with an apostrophe.'),
  taken: message('A sheet with this name already exists.'),
};

function RenameField({sheet}: {sheet: SheetTab}) {
  const engine = useEngine();
  const {trans} = useTrans();
  const [draft, setDraft] = useState(sheet.name);
  const [rejected, setRejected] = useState(false);
  const done = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const mounted = useRef(performance.now());

  useEffect(() => {
    const input = inputRef.current;
    input?.focus();
    input?.select();
  }, []);

  const finish = async (save: boolean) => {
    if (done.current) return;
    const name = draft.trim();
    if (save && name && name !== sheet.name) {
      const problem = await engine.client.host<'invalid' | 'taken' | null>('cellSheetNameProblem', sheet.index, name);
      if (problem) {
        setRejected(true);
        toast(NAME_ERRORS[problem]);
        inputRef.current?.focus();
        return;
      }
      await engine.client.host('cellSheetRename', sheet.index, name);
    }
    done.current = true;
    engine.store.set(RENAMING, null);
    engine.focus();
  };

  return (
    <TextField
      ref={inputRef}
      size="xs"
      autoSelectText
      invalid={rejected}
      aria-label={trans(message('Sheet name'))}
      data-sheets-rename
      data-engine-focus="keep"
      className="flex-shrink-0"
      inputClassName="!h-24 !px-8 text-sm"
      style={{width: Math.min(260, Math.max(64, draft.length * 8 + 20))}}
      value={draft}
      maxLength={31}
      spellCheck={false}
      onChange={event => {
        setRejected(false);
        setDraft(event.target.value);
      }}
      onBlur={() => {
        if (performance.now() - mounted.current < SETTLE_MS) requestAnimationFrame(() => inputRef.current?.focus());
        else void finish(true);
      }}
      onKeyDown={event => {
        event.stopPropagation();
        if (event.key === 'Enter') {
          event.preventDefault();
          void finish(true);
        } else if (event.key === 'Escape') {
          event.preventDefault();
          void finish(false);
        }
      }}
    />
  );
}

interface TabProps {
  sheet: SheetTab;
  active: boolean;
  nodes: MenuNode[];
  comments: number;
  renaming: boolean;
  dragged: boolean;
  onDragStart: (event: ReactPointerEvent<HTMLElement>, sheet: SheetTab) => void;
}

function Tab({sheet, active, nodes, comments, renaming, dragged, onDragStart}: TabProps) {
  const {run} = useCommand('tabs.show-sheet');
  const rename = useCommand('tabs.rename');
  return (
    <div
      data-sheet-tab={sheet.index}
      data-sheet-name={sheet.name}
      data-active={active || undefined}
      data-dragging={dragged || undefined}
      className={clsx(
        'relative flex h-[34px] flex-shrink-0 select-none items-center gap-6 self-start rounded-b-[8px] pl-12 pr-6 text-sm transition-colors',
        active ? 'bg-selected text-main' : 'text-muted hover:bg-hover hover:text-main',
        dragged ? 'cursor-grabbing opacity-[0.55]' : 'cursor-pointer',
      )}
      onPointerDown={event => {
        if (!renaming && !(event.target as HTMLElement).closest('[data-tool-menu]')) onDragStart(event, sheet);
      }}
      onClick={event => event.target === event.currentTarget && !renaming && run(sheet.index)}
    >
      {comments > 0 && (
        <span data-sheet-comments={comments} className="flex h-16 min-w-[16px] items-center justify-center rounded-full bg-fg-base/8 px-4 text-[11px] tabular-nums text-muted">
          {comments}
        </span>
      )}
      {renaming ? (
        <RenameField sheet={sheet} />
      ) : (
        <button
          type="button"
          className={clsx('max-w-[180px] truncate pr-2 outline-none', dragged ? 'cursor-grabbing' : 'cursor-pointer')}
          onMouseDown={event => event.preventDefault()}
          onClick={() => run(sheet.index)}
          onDoubleClick={() => rename.enabled && rename.run(sheet.index)}
        >
          {sheet.name}
        </button>
      )}
      <TabMenu sheet={sheet} nodes={nodes} />
      {sheet.color && <span aria-hidden data-sheet-color={sheet.color} className="pointer-events-none absolute bottom-[4px] left-12 right-12 h-[2px] rounded-full" style={{background: sheet.color}} />}
    </div>
  );
}

interface Slot {
  name: string;
  left: number;
  width: number;
}

interface DragState {
  name: string;
  from: number;
  startX: number;
  pointerX: number;
  active: boolean;
  slot: number;
  slots: Slot[];
}

const EDGE = 32;
const EDGE_SPEED = 14;
const DROP_DEVICE_PIXELS = 3;
const DROP_INSET = 4;
const TAB_HEIGHT = 34;

function slotAt(slots: Slot[], x: number) {
  return slots.reduce((count, slot) => (slot.left + slot.width / 2 < x ? count + 1 : count), 0);
}

const unchanged = (drag: DragState) => drag.slot === drag.from || drag.slot === drag.from + 1;

function dropLineAt(drag: DragState, contentWidth: number) {
  const {slots, slot} = drag;
  const last = slots[slots.length - 1];
  const gap = slots.length > 1 ? Math.max(0, slots[1].left - slots[0].left - slots[0].width) : 0;
  if (slot <= 0) return Math.max(2, slots[0].left - gap / 2);
  if (slot >= slots.length) return Math.min(contentWidth - 2, last.left + last.width + gap / 2);
  return (slots[slot - 1].left + slots[slot - 1].width + slots[slot].left) / 2;
}

export function SheetTabs({tabMenu}: {tabMenu: MenuNode[]}) {
  const {sheets, active} = useSheetList();
  const counts = useCommentCounts();
  const renaming = useRenaming();
  const editing = useEditorMode() !== 'view';
  const runner = useCommandRunner();
  const engine = useEngine();
  const visible = useMemo(() => sheets.filter(sheet => !sheet.hidden), [sheets]);
  const stripRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [edges, setEdges] = useState({start: false, end: false});
  const suppressClick = useRef(false);
  const dragRef = useRef<DragState | null>(null);
  const handleRef = useRef<HTMLElement | null>(null);
  const dragging = drag !== null;
  const short = useShort();

  useEffect(() => {
    stripRef.current?.querySelector<HTMLElement>('[data-sheet-tab][data-active]')?.scrollIntoView({block: 'nearest', inline: 'nearest', behavior: matches('(prefers-reduced-motion: reduce)') ? 'auto' : 'smooth'});
  }, [active, visible.length]);

  const measure = () => {
    const strip = stripRef.current;
    if (!strip) return;
    const start = strip.scrollLeft > 1;
    const end = strip.scrollLeft + strip.clientWidth < strip.scrollWidth - 1;
    setEdges(current => (current.start === start && current.end === end ? current : {start, end}));
  };

  useEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(strip);
    Array.from(strip.children).forEach(child => observer.observe(child));
    return () => observer.disconnect();
  }, [visible, renaming]);

  const update = (next: DragState | null) => {
    dragRef.current = next;
    setDrag(next);
  };

  useEffect(() => {
    if (!drag?.active) return;
    const previous = document.body.style.cursor;
    document.body.style.cursor = 'grabbing';
    return () => {
      document.body.style.cursor = previous;
    };
  }, [drag?.active]);

  useEffect(() => {
    if (!dragging) return;
    const strip = stripRef.current;
    let frame = 0;
    const silenceClick = () => {
      suppressClick.current = true;
      window.setTimeout(() => (suppressClick.current = false), 0);
    };
    const follow = (pointerX: number) => {
      const current = dragRef.current;
      if (!current || !strip) return;
      if (!current.active && Math.abs(pointerX - current.startX) <= DRAG_THRESHOLD) return;
      if (!current.active) handleRef.current?.focus({preventScroll: true});
      const x = pointerX - strip.getBoundingClientRect().left + strip.scrollLeft;
      update({...current, active: true, pointerX, slot: slotAt(current.slots, x)});
    };
    const scrollLoop = () => {
      const current = dragRef.current;
      frame = 0;
      if (!current?.active || !strip) return;
      const rect = strip.getBoundingClientRect();
      const speed =
        current.pointerX < rect.left + EDGE ? -EDGE_SPEED * (1 - Math.max(0, current.pointerX - rect.left) / EDGE) : current.pointerX > rect.right - EDGE ? EDGE_SPEED * (1 - Math.max(0, rect.right - current.pointerX) / EDGE) : 0;
      if (!speed) return;
      const before = strip.scrollLeft;
      strip.scrollLeft = before + speed;
      if (strip.scrollLeft !== before) follow(current.pointerX);
      frame = requestAnimationFrame(scrollLoop);
    };
    const move = (event: PointerEvent) => {
      follow(event.clientX);
      if (!frame) frame = requestAnimationFrame(scrollLoop);
    };
    const end = () => {
      const current = dragRef.current;
      update(null);
      if (!current?.active) return;
      silenceClick();
      engine.focus();
      if (unchanged(current)) return;
      const fromIndex = visible[current.from].index;
      const anchor = visible[current.slot];
      const to = anchor ? (anchor.index > fromIndex ? anchor.index - 1 : anchor.index) : sheets.length - 1;
      runner('tabs.move', {from: fromIndex, to});
    };
    const cancel = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !dragRef.current?.active) return;
      event.preventDefault();
      event.stopPropagation();
      silenceClick();
      update(null);
      engine.focus();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    window.addEventListener('keydown', cancel, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      window.removeEventListener('keydown', cancel, true);
    };
  }, [dragging, visible, sheets.length, runner, engine]);

  const startDrag = (event: ReactPointerEvent<HTMLElement>, sheet: SheetTab) => {
    const strip = stripRef.current;
    if (event.button !== 0 || !editing || visible.length < 2 || !strip || dragRef.current) return;
    const slots = Array.from(strip.querySelectorAll<HTMLElement>('[data-sheet-tab]')).map(tab => ({name: tab.dataset.sheetName ?? '', left: tab.offsetLeft, width: tab.offsetWidth}));
    const from = slots.findIndex(slot => slot.name === sheet.name);
    if (from < 0) return;
    handleRef.current = event.currentTarget.querySelector('button') ?? event.currentTarget;
    update({name: sheet.name, from, startX: event.clientX, pointerX: event.clientX, active: false, slot: from, slots});
  };

  const line = drag?.active && !unchanged(drag) && stripRef.current ? dropLineAt(drag, stripRef.current.scrollWidth) : null;
  const lineWidth = DROP_DEVICE_PIXELS / (window.devicePixelRatio || 1);

  return (
    <div data-sheets-tabs className={clsx('flex flex-shrink-0 items-center gap-4 border-t border-divider px-6', short ? 'h-36' : 'h-40')}>
      <AllSheetsMenu sheets={sheets} active={active} />
      <div
        ref={stripRef}
        data-sheets-strip
        data-dragging={drag?.active || undefined}
        className={clsx('relative flex h-full min-w-0 items-center gap-2 overflow-x-auto overflow-y-hidden [scrollbar-width:none]', drag?.active && 'cursor-grabbing [&_*]:!cursor-grabbing')}
        style={fadeMask(edges)}
        onScroll={measure}
        onClickCapture={event => {
          if (suppressClick.current) {
            event.stopPropagation();
            event.preventDefault();
          }
        }}
        onWheel={event => {
          const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
          if (delta) event.currentTarget.scrollBy({left: delta, behavior: 'smooth'});
        }}
      >
        {visible.map(sheet => (
          <Tab
            key={sheet.name}
            sheet={sheet}
            active={sheet.index === active}
            nodes={tabMenu}
            comments={counts[sheet.index] ?? 0}
            renaming={renaming === sheet.index}
            dragged={!!drag?.active && drag.name === sheet.name}
            onDragStart={startDrag}
          />
        ))}
        {line !== null && (
          <span
            aria-hidden
            data-sheets-drop
            className="pointer-events-none absolute rounded-full bg-primary"
            style={{left: line - lineWidth / 2, width: lineWidth, top: DROP_INSET, height: TAB_HEIGHT - 2 * DROP_INSET}}
          />
        )}
      </div>
      <ToolSlide show={editing}>
        <ToolButton id="tabs.add-sheet" placement="top" />
      </ToolSlide>
    </div>
  );
}
