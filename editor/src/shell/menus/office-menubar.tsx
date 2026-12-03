import {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import clsx from 'clsx';
import {AnimatePresence, m} from 'framer-motion';
import {CaretRightIcon, ChevronDownIcon} from '@drime-docs/icons';
import {message, type MessageDescriptor, Trans, useTrans} from '../../i18n';
import type {MenuNode} from '../../commands/command';
import {useEngine} from '../../engine/engine-context';
import {MENU_ROW, MenuRows} from './menu-rows';
import {MenubarPanel} from './menubar-panel';
import {useScrollFade} from '../../ui';
import {TOOL_SLIDE, useModeTransition} from '../toolbar/tool-slide';
import {useExtensionMenus} from '../editor-extensions';

export interface OfficeMenu {
  id: string;
  label: MessageDescriptor;
  items: MenuNode[];
}

const MORE = 'more';
const GAP = 2;
const MORE_WIDTH = 30;
const PANEL_MAX_WIDTH = 'calc(100vw - 24px)';

export function OfficeMenubar({menus: base}: {menus: OfficeMenu[]}) {
  const menus = useExtensionMenus(base);
  const rowRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [hidden, setHidden] = useState<string[]>([]);
  const widths = useRef(new Map<string, number>());
  const latest = useRef(menus);
  latest.current = menus;
  const openedByKeyboard = useRef(false);
  const order = useMemo(() => menus.map(menu => menu.id), [menus]);
  const current = menus.find(menu => menu.id === open);
  const folded = menus.filter(menu => hidden.includes(menu.id));
  const engine = useEngine();
  const animate = useModeTransition(menus);
  const fade = useScrollFade<HTMLDivElement>();
  const {trans} = useTrans();

  const fit = useCallback(() => {
    const row = rowRef.current;
    const room = row?.parentElement?.clientWidth;
    if (!row || !room) return;
    row.querySelectorAll<HTMLElement>('[data-menubar-slot]:not([data-folded])').forEach(slot => widths.current.set(slot.dataset.menubarSlot!, slot.offsetWidth));
    const ids = latest.current.map(menu => menu.id);
    const widthOf = (id: string) => widths.current.get(id) ?? 0;
    const total = ids.reduce((sum, id) => sum + widthOf(id) + GAP, -GAP);
    const next: string[] = [];
    if (total > room) {
      let used = MORE_WIDTH;
      for (const id of ids) {
        if (next.length || used + widthOf(id) + GAP > room) next.push(id);
        else used += widthOf(id) + GAP;
      }
    }
    setHidden(was => (was.length === next.length && was.every((id, index) => id === next[index]) ? was : next));
  }, []);

  useLayoutEffect(fit, [fit, menus]);

  useLayoutEffect(() => {
    const box = rowRef.current?.parentElement;
    if (!box) return;
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    return () => observer.disconnect();
  }, [fit]);

  const close = useCallback(
    (returnFocus = true) => {
      setOpen(null);
      if (returnFocus) engine.focus();
    },
    [engine],
  );

  useEffect(() => {
    if (!open) return;
    const onOutside = (event: Event) => {
      const target = event.target as Element | null;
      if (target?.closest?.('[role="menu"]') || rowRef.current?.contains(target)) return;
      close();
    };
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      }
    };
    document.addEventListener('pointerdown', onOutside, true);
    window.addEventListener('keydown', onEscape);
    return () => {
      document.removeEventListener('pointerdown', onOutside, true);
      window.removeEventListener('keydown', onEscape);
    };
  }, [open, close]);

  const move = (delta: number) => {
    const index = order.indexOf(open!);
    const next = order[(index + delta + order.length) % order.length];
    openedByKeyboard.current = true;
    setOpen(next);
    rowRef.current?.querySelector<HTMLElement>(`[data-menubar-trigger="${next}"]`)?.focus();
  };

  const moreOpen = open === MORE || (!!open && hidden.includes(open));

  return (
    <div
      ref={rowRef}
      role="menubar"
      data-menu-root
      className="relative flex items-center gap-2 text-sm"
      onKeyDown={event => {
        if (!open) return;
        const inFlyout = (event.target as Element).closest?.('[role="menu"] [role="menu"]');
        if (inFlyout) return;
        if (event.key === 'ArrowRight') {
          event.preventDefault();
          move(1);
        } else if (event.key === 'ArrowLeft') {
          event.preventDefault();
          move(-1);
        }
      }}
    >
      <AnimatePresence initial={false} custom={animate}>
        {menus.map(menu => {
          const isFolded = hidden.includes(menu.id);
          const isOpen = open === menu.id;
          return (
            <m.div
              key={menu.id}
              data-menubar-slot={menu.id}
              data-folded={isFolded || undefined}
              aria-hidden={isFolded || undefined}
              custom={animate}
              variants={TOOL_SLIDE}
              initial="hidden"
              animate="shown"
              exit="hidden"
              className={clsx('relative flex flex-shrink-0 overflow-hidden', isFolded && 'hidden')}
              onAnimationComplete={fit}
            >
              <button
                type="button"
                role="menuitem"
                aria-haspopup="menu"
                aria-expanded={isOpen}
                data-menubar-trigger={menu.id}
                className={clsx(
                  'h-28 whitespace-nowrap rounded-lg px-8 text-sm outline-none focus-visible:bg-hover',
                  isOpen ? 'bg-hover text-main' : 'text-main hover:bg-hover',
                )}
                onClick={event => {
                  event.stopPropagation();
                  if (isOpen) {
                    close();
                    return;
                  }
                  openedByKeyboard.current = event.detail === 0;
                  setOpen(menu.id);
                }}
                onMouseEnter={() => {
                  if (open && !isOpen) setOpen(menu.id);
                }}
              >
                <Trans {...menu.label} />
              </button>
            </m.div>
          );
        })}
      </AnimatePresence>
      {folded.length > 0 && (
        <button
          type="button"
          role="menuitem"
          aria-haspopup="menu"
          aria-expanded={moreOpen}
          aria-label={trans(message('More'))}
          data-menubar-trigger={MORE}
          data-menubar-more
          className={clsx(
            'flex h-28 w-28 flex-shrink-0 items-center justify-center rounded-lg text-main outline-none focus-visible:bg-hover',
            moreOpen ? 'bg-hover' : 'hover:bg-hover',
          )}
          onClick={event => {
            event.stopPropagation();
            if (open === MORE) {
              close();
              return;
            }
            openedByKeyboard.current = event.detail === 0;
            setOpen(MORE);
          }}
        >
          <ChevronDownIcon size="sm" className={clsx('transition-transform duration-200 motion-reduce:transition-none', moreOpen && 'rotate-180')} />
        </button>
      )}
      <MenubarPanel rowRef={rowRef} open={open} order={order}>
        {open === MORE ? (
          <div role="menu" className="rounded-[15px] p-5" style={{minWidth: 200, maxWidth: PANEL_MAX_WIDTH}}>
            {folded.map(menu => (
              <button
                key={menu.id}
                type="button"
                role="menuitem"
                aria-haspopup="menu"
                data-menubar-folded={menu.id}
                className={MENU_ROW}
                onClick={() => setOpen(menu.id)}
              >
                <span className="min-w-0 flex-auto truncate">
                  <Trans {...menu.label} />
                </span>
                <CaretRightIcon size="sm" className="flex-shrink-0 text-muted" />
              </button>
            ))}
          </div>
        ) : (
          current && (
            <div
              ref={fade}
              role="menu"
              className="docs-scrollbar docs-scroll-fade overflow-y-auto overflow-x-hidden rounded-[15px] p-5"
              style={{minWidth: 296, maxWidth: PANEL_MAX_WIDTH, maxHeight: 'var(--docs-available-height, none)'}}
            >
              <MenuRows nodes={current.items} close={close} autoFocus={openedByKeyboard.current} />
            </div>
          )
        )}
      </MenubarPanel>
    </div>
  );
}
