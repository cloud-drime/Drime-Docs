import React, {createContext, KeyboardEvent, PointerEvent as ReactPointerEvent, ReactNode, SetStateAction, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import clsx from 'clsx';
import {Trans} from '../../i18n';
import {MENU_DIVIDER_SPACING, MENU_PANEL_PADDING, MENU_PANEL_RADIUS, MENU_ROW_RADIUS, mergeRefs, scrollRowIntoView, useAnchoredPanel, useModifierNames, useScrollFade} from '../../ui';
import {CaretRightIcon, CheckIcon} from '@drime-docs/icons';
import type {MenuNode, ShortcutDef} from '../../commands/command';
import {useCommand} from '../../commands/command-context';
import {useEngine} from '../../engine/engine-context';
import {formatShortcut} from './format-shortcut';

export const MENU_ROW = clsx(
  'flex h-40 w-full items-center gap-12 pl-10 pr-14 text-left text-sm text-main outline-none whitespace-nowrap',
  'disabled:opacity-40 enabled:hover:bg-hover focus-visible:bg-hover',
  MENU_ROW_RADIUS,
);

function RowIcon({children}: {children?: ReactNode}) {
  return (
    <span data-row-icon className="flex h-20 w-20 flex-shrink-0 items-center justify-center">
      {children}
    </span>
  );
}

export function ShortcutText({shortcut}: {shortcut: ShortcutDef}) {
  return <>{formatShortcut(shortcut, useModifierNames())}</>;
}

function CommandRow({node, close}: {node: Extract<MenuNode, {type: 'command'}>; close: () => void}) {
  const {command, enabled, checked, label, icon, run} = useCommand(node.id);
  const role = checked === undefined ? 'menuitem' : 'menuitemcheckbox';
  return (
    <button
      type="button"
      role={role}
      aria-checked={checked === undefined ? undefined : checked === 'mixed' ? 'mixed' : checked}
      disabled={!enabled}
      data-command={node.id}
      className={MENU_ROW}
      onClick={() => {
        close();
        run(node.value);
      }}
    >
      <RowIcon>{node.icon ?? icon}</RowIcon>
      <span className="min-w-0 flex-auto truncate">
        <Trans {...(node.label ?? label)} />
      </span>
      {command.shortcut && <span className="flex-shrink-0 pl-24 text-xs text-muted [@media(pointer:coarse)]:hidden"><ShortcutText shortcut={command.shortcut} /></span>}
      {checked === true && <CheckIcon size="sm" className="flex-shrink-0" />}
    </button>
  );
}

interface MenuLevel {
  open: string | null;
  setOpen: (open: SetStateAction<string | null>) => void;
  hovered: HTMLElement | null;
}

const MenuLevelContext = createContext<MenuLevel>({open: null, setOpen: () => {}, hovered: null});

const FLYOUT_CLOSE_DELAY = 200;
const FLYOUT_GAP = 6;
const FLYOUT_INSET = 6;

function SubmenuRow({node, close, plain}: {node: Extract<MenuNode, {type: 'submenu'}>; close: () => void; plain?: boolean}) {
  const level = useContext(MenuLevelContext);
  const open = level.open === node.id;
  const [byKeyboard, setByKeyboard] = useState(false);
  const rowRef = useRef<HTMLButtonElement>(null);
  const timer = useRef<number>();
  const enabled = node.useEnabled ? node.useEnabled() : true;

  const wrapperRef = useRef<HTMLDivElement>(null);
  const pressed = useRef(false);

  const show = () => {
    window.clearTimeout(timer.current);
    if (enabled) level.setOpen(node.id);
  };
  const hide = () => {
    window.clearTimeout(timer.current);
    if (pressed.current) return;
    timer.current = window.setTimeout(() => level.setOpen(current => (current === node.id ? null : current)), FLYOUT_CLOSE_DELAY);
  };
  const openWithKeyboard = () => {
    setByKeyboard(true);
    show();
  };
  const press = () => {
    pressed.current = true;
    const release = (event: PointerEvent) => {
      window.removeEventListener('pointerup', release, true);
      window.removeEventListener('pointercancel', release, true);
      pressed.current = false;
      const under = document.elementFromPoint(event.clientX, event.clientY);
      if (!under || !(wrapperRef.current?.contains(under) || under.closest('[role="menu"]'))) hide();
    };
    window.addEventListener('pointerup', release, true);
    window.addEventListener('pointercancel', release, true);
  };

  return (
    <div ref={wrapperRef} onPointerEnter={show} onPointerLeave={hide}>
      <button
        ref={rowRef}
        type="button"
        role="menuitem"
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={!enabled}
        data-submenu-trigger
        data-submenu={node.id}
        className={clsx(MENU_ROW, open && (!level.hovered || level.hovered === rowRef.current) && 'bg-hover')}
        onClick={event => (event.detail === 0 ? openWithKeyboard() : show())}
        onKeyDown={event => {
          if (event.key === 'ArrowRight') {
            event.preventDefault();
            event.stopPropagation();
            openWithKeyboard();
          }
        }}
      >
        {(!plain || node.icon) && <RowIcon>{node.icon}</RowIcon>}
        <span className="min-w-0 flex-auto truncate">
          <Trans {...node.label} />
        </span>
        <CaretRightIcon size="sm" className="flex-shrink-0 text-muted" />
      </button>
      {open && (
        <Flyout anchor={rowRef} roomy={plain || node.items.some(item => item.type !== 'custom')} onClose={() => level.setOpen(null)} onPointerEnter={show} onPointerLeave={hide} onPointerDown={press}>
          <MenuRows nodes={node.items} close={close} autoFocus={byKeyboard} plain={plain} />
        </Flyout>
      )}
    </div>
  );
}

function Flyout({
  anchor,
  roomy,
  children,
  onClose,
  onPointerEnter,
  onPointerLeave,
  onPointerDown,
}: {
  anchor: React.RefObject<HTMLElement>;
  roomy: boolean;
  children: ReactNode;
  onClose: () => void;
  onPointerEnter: () => void;
  onPointerLeave: () => void;
  onPointerDown: () => void;
}) {
  const {refs, floatingStyles, isPositioned} = useAnchoredPanel({
    placement: 'right-start',
    fallbackPlacements: ['left-start'],
    offset: {mainAxis: FLYOUT_GAP, alignmentAxis: -FLYOUT_INSET},
  });
  const fade = useScrollFade<HTMLDivElement>();

  useLayoutEffect(() => {
    refs.setReference(anchor.current);
  }, [anchor, refs]);

  return createPortal(
    <div
      ref={mergeRefs(refs.setFloating, fade)}
      role="menu"
      data-state={isPositioned ? 'open' : undefined}
      data-docs-flyout
      className={clsx('docs-panel docs-scrollbar docs-scroll-fade z-popover overflow-y-auto overflow-x-hidden border border-divider bg-paper shadow-xl', roomy && 'min-w-[240px]', MENU_PANEL_RADIUS, MENU_PANEL_PADDING)}
      style={{...floatingStyles, visibility: isPositioned ? undefined : 'hidden'}}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      onPointerDown={onPointerDown}
      onKeyDown={event => {
        if (event.key === 'ArrowLeft' || event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          onClose();
          anchor.current?.focus();
        }
      }}
    >
      {children}
    </div>,
    document.body,
  );
}

export function MenuRows({nodes, close: closeMenu, autoFocus, plain}: {nodes: MenuNode[]; close: () => void; autoFocus?: boolean; plain?: boolean}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const engine = useEngine();
  const [open, setOpen] = useState<string | null>(null);
  const [hovered, setHovered] = useState<HTMLElement | null>(null);
  const level = useMemo(() => ({open, setOpen, hovered}), [open, hovered]);
  const close = useCallback(() => {
    closeMenu();
    engine.restoreFocus();
  }, [closeMenu, engine]);

  useLayoutEffect(() => {
    if (autoFocus) focusable(containerRef.current)[0]?.focus();
  }, [autoFocus]);

  const onKeyDown = useCallback((event: KeyboardEvent<HTMLDivElement>) => {
    const items = focusable(containerRef.current);
    const index = items.indexOf(document.activeElement as HTMLElement);
    let next: HTMLElement | undefined;
    if (event.key === 'ArrowDown') next = items[(index + 1) % items.length];
    else if (event.key === 'ArrowUp') next = items[(index - 1 + items.length) % items.length];
    else if (event.key === 'Home') next = items[0];
    else if (event.key === 'End') next = items[items.length - 1];
    else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey) {
      const char = event.key.toLowerCase();
      const ordered = [...items.slice(index + 1), ...items.slice(0, index + 1)];
      next = ordered.find(item => item.textContent?.trim().toLowerCase().startsWith(char));
    }
    if (next) {
      event.preventDefault();
      event.stopPropagation();
      next.focus({preventScroll: true});
      scrollRowIntoView(next);
    }
  }, []);

  const onPointerOver = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    const row = ownRow(containerRef.current, event.target);
    if (!row) return;
    setHovered(row);
    const active = document.activeElement;
    if (active !== row && active instanceof HTMLElement && !(active instanceof HTMLInputElement) && active.closest('[role="menu"],[data-menu-root]') && !row.matches(':disabled')) row.focus({preventScroll: true});
  }, []);

  return (
    <MenuLevelContext.Provider value={level}>
      <div ref={containerRef} onKeyDown={onKeyDown} onPointerOver={onPointerOver} onPointerLeave={() => setHovered(null)}>
        {nodes.map((node, index) => {
          switch (node.type) {
            case 'separator':
              return <div key={`sep${index}`} role="separator" className={clsx('-mx-5 border-t border-divider', MENU_DIVIDER_SPACING)} />;
            case 'command':
              return <CommandRow key={`${node.id}${index}`} node={node} close={close} />;
            case 'submenu':
              return <SubmenuRow key={node.id} node={node} close={close} plain={plain} />;
            case 'custom':
              return <React.Fragment key={node.id}>{node.render(close)}</React.Fragment>;
          }
        })}
      </div>
    </MenuLevelContext.Provider>
  );
}

function ownRow(root: HTMLElement | null, target: EventTarget): HTMLElement | null {
  const row = target instanceof Element ? target.closest<HTMLElement>('button,[role^="menuitem"]') : null;
  if (!root || !row) return null;
  return row.closest('[role="menu"],[data-menu-root]') === root.closest('[role="menu"],[data-menu-root]') ? row : null;
}

function focusable(root: HTMLElement | null): HTMLElement[] {
  if (!root) return [];
  return Array.from(root.querySelectorAll<HTMLElement>('button:not(:disabled),[role="menuitem"]:not([aria-disabled="true"]):not(:disabled)')).filter(
    element => element.closest('[role="menu"],[data-menu-root]') === root.closest('[role="menu"],[data-menu-root]'),
  );
}
