import {FocusEvent, ReactNode, useId, useRef, useState} from 'react';
import clsx from 'clsx';
import {FloatingPortal} from '@floating-ui/react';
import {ChevronDownIcon} from '../icons/kit-icons';
import {PopoverSurface} from '../overlays/popover-surface';
import {usePortalRoot} from '../overlays/portal-root';
import {usePopover} from '../overlays/use-popover';
import {mergeRefs, useControllableState} from '../utils';
import {FIELD_DESCRIPTION, FIELD_FONT, FIELD_LABEL, fieldClassName, FieldSize} from './field-style';
import {collectOptions, ListboxRows, ListItem, matches, optionId, PrimitiveValue, useListKeys} from './listbox';

export interface ComboBoxProps {
  inputValue?: string;
  defaultInputValue?: string;
  onInputValueChange?: (value: string) => void;
  selectedValue?: PrimitiveValue | null;
  onSelectionChange?: (value: PrimitiveValue) => void;
  onItemSelected?: (value: PrimitiveValue) => void;
  allowCustomValue?: boolean;
  label?: ReactNode;
  'aria-label'?: string;
  placeholder?: string;
  description?: ReactNode;
  disabled?: boolean;
  size?: FieldSize;
  className?: string;
  onBlur?: (event: FocusEvent<HTMLInputElement>) => void;
  children: ReactNode;
}

export function ComboBox({
  inputValue,
  defaultInputValue = '',
  onInputValueChange,
  selectedValue,
  onSelectionChange,
  onItemSelected,
  allowCustomValue,
  label,
  'aria-label': ariaLabel,
  placeholder,
  description,
  disabled,
  size = 'md',
  className,
  onBlur,
  children,
}: ComboBoxProps) {
  const id = useId();
  const listId = `${id}-list`;
  const input = useRef<HTMLInputElement | null>(null);
  const portalRoot = usePortalRoot();
  const items = collectOptions(children);
  const [text, setText] = useControllableState(inputValue, defaultInputValue, onInputValueChange);
  const [filter, setFilter] = useState('');
  const [open, setOpenState] = useState(false);
  const [active, setActive] = useState(-1);
  const visible = filter ? items.filter(item => matches(item, filter)) : items;

  const setOpen = (next: boolean, query = '') => {
    setFilter(query);
    if (next) {
      const list = query ? items.filter(item => matches(item, query)) : items;
      setActive(query ? (list.length ? 0 : -1) : list.findIndex(item => item.value === selectedValue || item.text === text));
    }
    setOpenState(next);
  };

  const popover = usePopover({open, onOpenChange: next => setOpen(next), placement: 'bottom-start', offset: 4, matchWidth: true, role: 'listbox'});

  const pick = (item: ListItem) => {
    setText(item.text);
    onSelectionChange?.(item.value);
    onItemSelected?.(item.value);
    setOpen(false);
  };

  const keys = useListKeys({items: visible, open, setOpen, active, setActive, pick});

  return (
    <div className={clsx(FIELD_FONT[size], className)}>
      {label && (
        <label htmlFor={id} className={clsx(FIELD_LABEL, disabled && 'text-disabled')}>
          {label}
        </label>
      )}
      <div className="relative isolate">
        <input
          id={id}
          role="combobox"
          autoComplete="off"
          aria-label={ariaLabel}
          aria-autocomplete="list"
          aria-controls={open ? listId : undefined}
          aria-activedescendant={open && active >= 0 ? optionId(listId, active) : undefined}
          disabled={disabled}
          placeholder={placeholder}
          value={text}
          {...popover.getReferenceProps({
            ref: mergeRefs(input, popover.refs.setReference),
            onChange: event => {
              const next = (event.target as HTMLInputElement).value;
              setText(next);
              setOpen(true, next);
            },
            onKeyDown: event => {
              if (event.key === 'Enter' && open && active < 0 && allowCustomValue) setOpen(false);
              keys(event);
            },
            onBlur: (event: FocusEvent<HTMLInputElement>) => {
              setOpen(false);
              if (!allowCustomValue) {
                const chosen = items.find(item => item.value === selectedValue);
                setText(chosen?.text ?? '');
              }
              onBlur?.(event);
            },
          })}
          className={clsx(fieldClassName({size, disabled}), 'pl-12 pr-36')}
        />
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          aria-hidden
          onMouseDown={event => event.preventDefault()}
          onClick={() => {
            input.current?.focus();
            setOpen(!open);
          }}
          className="absolute right-4 top-1/2 flex h-28 w-28 -translate-y-1/2 items-center justify-center rounded-lg text-muted hover:bg-hover hover:text-main"
        >
          <ChevronDownIcon size="xs" className={clsx('transition-transform duration-150', open && 'rotate-180')} />
        </button>
      </div>
      {description && <div className={FIELD_DESCRIPTION}>{description}</div>}
      {popover.isMounted && visible.length > 0 && (
        <FloatingPortal root={portalRoot}>
          <div
            ref={popover.refs.setFloating}
            style={popover.floatingStyles}
            {...popover.getFloatingProps()}
            data-status={popover.status}
            className="docs-floating z-popover outline-none"
          >
            <PopoverSurface role="presentation">
              <ListboxRows id={listId} items={visible} active={active} selected={selectedValue} onActive={setActive} onPick={pick} />
            </PopoverSurface>
          </div>
        </FloatingPortal>
      )}
    </div>
  );
}
