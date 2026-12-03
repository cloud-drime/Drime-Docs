import {Children, isValidElement, KeyboardEvent, ReactNode, useEffect, useRef} from 'react';
import clsx from 'clsx';
import {CheckIcon} from '../icons/kit-icons';
import {MENU_ROW_RADIUS} from '../overlays/menu-geometry';
import {textOf} from '../utils';

export type PrimitiveValue = string | number;

export interface OptionProps {
  value: PrimitiveValue;
  children?: ReactNode;
  textLabel?: string;
  description?: ReactNode;
  startIcon?: ReactNode;
  disabled?: boolean;
}

export function Option(_: OptionProps): null {
  return null;
}

export interface ListItem {
  value: PrimitiveValue;
  label: ReactNode;
  text: string;
  description?: ReactNode;
  startIcon?: ReactNode;
  disabled: boolean;
}

export function collectOptions(children: ReactNode): ListItem[] {
  return Children.toArray(children)
    .filter(child => isValidElement<OptionProps>(child) && 'value' in (child.props as object))
    .map(child => {
      const {value, children: label, textLabel, description, startIcon, disabled} = (child as {props: OptionProps}).props;
      return {value, label: label ?? String(value), text: textLabel ?? (textOf(label) || String(value)), description, startIcon, disabled: !!disabled};
    });
}

export function matches(item: ListItem, query: string) {
  return item.text.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());
}

function step(items: ListItem[], from: number, direction: 1 | -1) {
  for (let offset = 1; offset <= items.length; offset++) {
    const index = (from + offset * direction + items.length * 2) % items.length;
    if (!items[index].disabled) return index;
  }
  return -1;
}

interface ListKeysOptions {
  items: ListItem[];
  open: boolean;
  setOpen: (open: boolean) => void;
  active: number;
  setActive: (index: number) => void;
  pick: (item: ListItem) => void;
  typeahead?: boolean;
}

export function useListKeys({items, open, setOpen, active, setActive, pick, typeahead}: ListKeysOptions) {
  const buffer = useRef({text: '', at: 0});
  return (event: KeyboardEvent) => {
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp':
        event.preventDefault();
        if (!open) setOpen(true);
        else setActive(step(items, active, event.key === 'ArrowDown' ? 1 : -1));
        return;
      case 'Home':
      case 'End':
        if (!open) return;
        event.preventDefault();
        setActive(event.key === 'Home' ? step(items, -1, 1) : step(items, items.length, -1));
        return;
      case 'Enter':
        if (open && items[active]) {
          event.preventDefault();
          pick(items[active]);
        }
        return;
      case 'Tab':
        if (open) setOpen(false);
        return;
    }
    if (!typeahead || event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === ' ' && !buffer.current.text) {
      event.preventDefault();
      if (!open) setOpen(true);
      else if (items[active]) pick(items[active]);
      return;
    }
    const now = Date.now();
    buffer.current = {text: (now - buffer.current.at > 600 ? '' : buffer.current.text) + event.key.toLocaleLowerCase(), at: now};
    const found = items.findIndex(item => !item.disabled && item.text.toLocaleLowerCase().startsWith(buffer.current.text));
    if (found >= 0) {
      if (!open) setOpen(true);
      setActive(found);
    }
  };
}

interface ListboxRowsProps {
  id: string;
  items: ListItem[];
  active: number;
  selected: PrimitiveValue | null | undefined;
  onActive: (index: number) => void;
  onPick: (item: ListItem) => void;
  empty?: ReactNode;
}

export const optionId = (listId: string, index: number) => `${listId}-option-${index}`;

export function ListboxRows({id, items, active, selected, onActive, onPick, empty}: ListboxRowsProps) {
  useEffect(() => {
    if (active >= 0) document.getElementById(optionId(id, active))?.scrollIntoView({block: 'nearest'});
  }, [id, active]);

  if (!items.length) return empty ? <div className="px-10 py-8 text-sm text-muted">{empty}</div> : null;

  return (
    <div id={id} role="listbox" className="flex flex-col">
      {items.map((item, index) => {
        const isSelected = item.value === selected;
        return (
          <div
            key={String(item.value)}
            id={optionId(id, index)}
            role="option"
            aria-selected={isSelected}
            aria-disabled={item.disabled || undefined}
            onMouseDown={event => event.preventDefault()}
            onMouseMove={() => !item.disabled && index !== active && onActive(index)}
            onClick={() => !item.disabled && onPick(item)}
            className={clsx(
              'flex min-h-36 cursor-pointer select-none items-center gap-10 px-10 py-6 text-sm',
              MENU_ROW_RADIUS,
              index === active && 'bg-hover',
              isSelected && 'font-medium',
              item.disabled && 'pointer-events-none text-disabled',
            )}
          >
            {item.startIcon}
            <span className="min-w-0 flex-auto">
              <span className="block truncate">{item.label}</span>
              {item.description && <span className="block text-xs text-muted">{item.description}</span>}
            </span>
            {isSelected && <CheckIcon size="xs" className="text-main" />}
          </div>
        );
      })}
    </div>
  );
}
