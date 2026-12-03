import {ReactNode, useId, useRef, useState} from 'react';
import clsx from 'clsx';
import {FloatingPortal, Placement} from '@floating-ui/react';
import {ChevronDownIcon} from '../icons/kit-icons';
import {PopoverSurface} from '../overlays/popover-surface';
import {usePortalRoot} from '../overlays/portal-root';
import {usePopover} from '../overlays/use-popover';
import {mergeRefs, useControllableState} from '../utils';
import {FIELD_DESCRIPTION, FIELD_FONT, FIELD_LABEL, fieldClassName, FieldSize} from './field-style';
import {collectOptions, ListboxRows, ListItem, matches, optionId, PrimitiveValue, useListKeys} from './listbox';
import {SearchField} from './search-field';

export interface SelectProps {
  selectedValue?: PrimitiveValue | null;
  defaultSelectedValue?: PrimitiveValue | null;
  onSelectionChange?: (value: PrimitiveValue) => void;
  label?: ReactNode;
  'aria-label'?: string;
  placeholder?: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
  size?: FieldSize;
  className?: string;
  showSearchField?: boolean;
  inputValue?: string;
  onInputValueChange?: (value: string) => void;
  placement?: Placement;
  children: ReactNode;
}

export function Select({
  selectedValue,
  defaultSelectedValue = null,
  onSelectionChange,
  label,
  'aria-label': ariaLabel,
  placeholder,
  description,
  disabled,
  size = 'md',
  className,
  showSearchField,
  inputValue,
  onInputValueChange,
  placement = 'bottom-start',
  children,
}: SelectProps) {
  const id = useId();
  const listId = `${id}-list`;
  const trigger = useRef<HTMLButtonElement | null>(null);
  const portalRoot = usePortalRoot();
  const items = collectOptions(children);
  const [selected, setSelected] = useControllableState<PrimitiveValue | null>(selectedValue, defaultSelectedValue, value => {
    if (value != null) onSelectionChange?.(value);
  });
  const [query, setQuery] = useControllableState(inputValue, '', onInputValueChange);
  const [open, setOpenState] = useState(false);
  const [active, setActive] = useState(-1);
  const visible = showSearchField && query ? items.filter(item => matches(item, query)) : items;
  const current = items.find(item => item.value === selected);

  const setOpen = (next: boolean) => {
    if (next === open) return;
    if (next) setActive(Math.max(0, visible.findIndex(item => item.value === selected)));
    else if (inputValue === undefined) setQuery('');
    setOpenState(next);
  };

  const popover = usePopover({
    open,
    onOpenChange: setOpen,
    placement,
    offset: 4,
    matchWidth: true,
    role: showSearchField ? 'dialog' : 'listbox',
  });

  const pick = (item: ListItem) => {
    setSelected(item.value);
    setOpen(false);
    trigger.current?.focus();
  };

  const onKeyDown = useListKeys({items: visible, open, setOpen, active, setActive, pick, typeahead: !showSearchField});

  return (
    <div className={clsx(FIELD_FONT[size], className)}>
      {label && (
        <label htmlFor={id} className={clsx(FIELD_LABEL, disabled && 'text-disabled')}>
          {label}
        </label>
      )}
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-activedescendant={open && !showSearchField && active >= 0 ? optionId(listId, active) : undefined}
        data-open={open}
        {...popover.getReferenceProps({
          ref: mergeRefs(trigger, popover.refs.setReference),
          onClick: () => setOpen(!open),
          onKeyDown,
        })}
        className={clsx(fieldClassName({size, disabled}), 'flex items-center gap-8 pl-12 pr-12')}
      >
        <span className={clsx('min-w-0 flex-auto truncate text-left', !current && 'text-muted')}>{current ? current.label : placeholder}</span>
        <ChevronDownIcon size="xs" className={clsx('flex-shrink-0 text-muted transition-transform duration-150', open && 'rotate-180')} />
      </button>
      {description && <div className={FIELD_DESCRIPTION}>{description}</div>}
      {popover.isMounted && (
        <FloatingPortal root={portalRoot}>
          <div
            ref={popover.refs.setFloating}
            style={popover.floatingStyles}
            {...popover.getFloatingProps()}
            data-status={popover.status}
            className="docs-floating z-popover outline-none"
          >
            <PopoverSurface role="presentation" className="flex flex-col gap-4">
              {showSearchField && (
                <SearchField
                  size="sm"
                  autoFocus
                  value={query}
                  onChange={next => {
                    setQuery(next);
                    setActive(0);
                  }}
                  onKeyDown={onKeyDown}
                />
              )}
              <ListboxRows id={listId} items={visible} active={active} selected={selected} onActive={setActive} onPick={pick} />
            </PopoverSurface>
          </div>
        </FloatingPortal>
      )}
    </div>
  );
}
