import {Children, createContext, isValidElement, KeyboardEvent, ReactElement, ReactNode, useContext, useRef} from 'react';
import clsx from 'clsx';
import type {Placement} from '@floating-ui/react';
import {DialogTrigger} from './dialog-trigger';
import {useDialogContext} from './dialog-context';
import {MENU_DIVIDER_SPACING, MENU_ROW_RADIUS} from './menu-geometry';
import {PopoverSurface} from './popover-surface';

type MenuValue = string | number;

const MenuSelect = createContext<(value: MenuValue) => void>(() => {});

export interface MenuTriggerProps {
  children: [ReactElement, ReactElement];
  onItemSelected?: (value: MenuValue) => void;
  placement?: Placement;
  width?: number;
}

export function MenuTrigger({children, onItemSelected, placement = 'bottom-start', width}: MenuTriggerProps) {
  const [trigger, menu] = Children.toArray(children).filter(isValidElement) as ReactElement[];
  return (
    <DialogTrigger type="popover" placement={placement} offset={6}>
      {trigger}
      <MenuPanel width={width} onSelect={value => onItemSelected?.(value)}>
        {menu}
      </MenuPanel>
    </DialogTrigger>
  );
}

function MenuPanel({children, width, onSelect}: {children: ReactNode; width?: number; onSelect: (value: MenuValue) => void}) {
  const {close} = useDialogContext();
  const ref = useRef<HTMLDivElement>(null);
  const select = (value: MenuValue) => {
    close();
    onSelect(value);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const rows = Array.from(ref.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)') ?? []);
    const index = rows.indexOf(document.activeElement as HTMLElement);
    const next = event.key === 'ArrowDown' ? rows[(index + 1) % rows.length] : event.key === 'ArrowUp' ? rows[(index - 1 + rows.length) % rows.length] : undefined;
    if (!next) return;
    event.preventDefault();
    next.focus();
  };
  return (
    <MenuSelect.Provider value={select}>
      <PopoverSurface ref={ref} width={width} className="min-w-[240px]" onKeyDown={onKeyDown}>
        {children}
      </PopoverSurface>
    </MenuSelect.Provider>
  );
}

export function Menu({children}: {children: ReactNode}) {
  return <>{children}</>;
}

export function MenuSection({label, children}: {label?: ReactNode; children: ReactNode}) {
  return (
    <div role="group" className="mt-5 border-t border-divider pt-5 first:mt-0 first:border-t-0 first:pt-0">
      {label && <div className="block px-14 py-10 text-xs uppercase text-muted">{label}</div>}
      {children}
    </div>
  );
}

export interface MenuItemProps {
  value: MenuValue;
  children: ReactNode;
  startIcon?: ReactNode;
  endSection?: ReactNode;
  disabled?: boolean;
}

export function MenuItem({value, children, startIcon, endSection, disabled}: MenuItemProps) {
  const select = useContext(MenuSelect);
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      className={clsx(
        'flex h-40 w-full items-center gap-12 whitespace-nowrap pl-10 pr-14 text-left text-sm text-main outline-none enabled:hover:bg-hover focus-visible:bg-hover disabled:opacity-40',
        MENU_ROW_RADIUS,
      )}
      onClick={() => select(value)}
    >
      {startIcon && <span className="flex h-20 w-20 flex-shrink-0 items-center justify-center">{startIcon}</span>}
      <span className="min-w-0 flex-auto">{children}</span>
      {endSection && <span className="flex flex-shrink-0 items-center">{endSection}</span>}
    </button>
  );
}

export function MenuDivider() {
  return <div role="separator" className={clsx('-mx-5 border-t border-divider', MENU_DIVIDER_SPACING)} />;
}
