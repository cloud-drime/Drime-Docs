import {KeyboardEvent, useEffect, useId, useLayoutEffect, useMemo, useRef, useState} from 'react';
import clsx from 'clsx';
import {CheckIcon, EditIcon} from '@drime-docs/icons';
import {message, Trans, useTrans} from '../../../i18n';
import {IconButton, MENU_ROW_RADIUS, MenuDivider, PopoverSurface, SearchField, Tooltip} from '../../../ui';
import {useEngine} from '../../../engine/engine-context';
import {useCommand} from '../../../commands/command-context';

export interface ListMenu {
  at: number;
  items: string[];
  current: string;
  origin: {x: number; y: number};
  rect: {x: number; y: number; width: number; height: number};
}

const SEARCH_FROM = 8;

export function ListPopover({menu, onClose}: {menu: ListMenu; onClose: (picked: boolean) => void}) {
  const engine = useEngine();
  const {trans} = useTrans();
  const edit = useCommand('data.dropdown');
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [position, setPosition] = useState<{left: number; top: number} | null>(null);
  const searchable = menu.items.length >= SEARCH_FROM;
  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return menu.items.map((label, index) => ({label, index})).filter(item => !needle || item.label.toLowerCase().includes(needle));
  }, [menu.items, query]);
  const [active, setActive] = useState(() => Math.max(0, menu.items.indexOf(menu.current)));
  const width = Math.min(320, Math.max(200, menu.rect.width));

  useLayoutEffect(() => {
    const frame = engine.frame()?.getBoundingClientRect();
    if (!frame) return;
    const height = ref.current?.offsetHeight ?? 240;
    const cellLeft = frame.left + menu.origin.x + menu.rect.x;
    const below = frame.top + menu.origin.y + menu.rect.y + menu.rect.height + 4;
    const above = frame.top + menu.origin.y + menu.rect.y - height - 4;
    const left = Math.max(8, Math.min(window.innerWidth - width - 8, cellLeft));
    const top = below + height > window.innerHeight - 8 && above > 8 ? above : Math.min(below, window.innerHeight - height - 8);
    setPosition({left, top});
  }, [engine, menu, width]);

  useEffect(() => {
    (searchable ? ref.current?.querySelector<HTMLInputElement>('input') : listRef.current)?.focus();
    const onDown = (event: PointerEvent) => !ref.current?.contains(event.target as Node) && onClose(false);
    window.addEventListener('pointerdown', onDown, true);
    return () => window.removeEventListener('pointerdown', onDown, true);
  }, [onClose, searchable]);

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({block: 'nearest'});
  }, [active]);

  const pick = (index: number) => {
    void engine.client.host('cellListPick', index).finally(() => {
      onClose(true);
      engine.focus();
    });
  };

  const openEditor = () => {
    onClose(false);
    edit.run();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const position = shown.findIndex(item => item.index === active);
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const next = shown[Math.max(0, Math.min(shown.length - 1, position + (event.key === 'ArrowDown' ? 1 : -1)))];
      if (next) setActive(next.index);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const chosen = shown.find(item => item.index === active) ?? shown[0];
      if (chosen) pick(chosen.index);
    } else if (event.key === 'Escape' || event.key === 'Tab') {
      event.preventDefault();
      onClose(false);
      engine.focus();
    }
  };

  return (
    <PopoverSurface
      ref={ref}
      role="dialog"
      aria-label={trans(message('Choose a value'))}
      width={width}
      maxHeight="min(50vh, 360px)"
      className="flex flex-col"
      style={{position: 'fixed', left: position?.left ?? -9999, top: position?.top ?? -9999, zIndex: 60}}
      onKeyDown={onKeyDown}
    >
      {searchable && (
        <SearchField
          size="sm"
          className="mb-4 flex-shrink-0"
          value={query}
          placeholder={trans(message('Search'))}
          onChange={value => {
            setQuery(value);
            const needle = value.trim().toLowerCase();
            const first = menu.items.findIndex(label => label.toLowerCase().includes(needle));
            if (first >= 0) setActive(first);
          }}
        />
      )}
      <div
        ref={listRef}
        role="listbox"
        tabIndex={-1}
        aria-activedescendant={shown.some(item => item.index === active) ? `${id}-${active}` : undefined}
        className="docs-scrollbar flex min-h-0 flex-col overflow-y-auto outline-none"
      >
        {shown.length ? (
          shown.map(item => {
            const selected = item.label === menu.current;
            return (
              <button
                key={item.index}
                id={`${id}-${item.index}`}
                type="button"
                role="option"
                aria-selected={selected}
                data-index={item.index}
                className={clsx('flex h-36 w-full flex-shrink-0 items-center gap-8 px-8 text-left outline-none', MENU_ROW_RADIUS, item.index === active ? 'bg-hover' : 'hover:bg-hover')}
                onMouseDown={event => event.preventDefault()}
                onMouseEnter={() => setActive(item.index)}
                onClick={() => pick(item.index)}
              >
                <span className="flex h-24 min-w-0 items-center rounded-full bg-selected px-10 text-[13px] leading-none text-main">
                  <span className="truncate">{item.label === '' ? <span className="text-muted">{trans(message('(Empty)'))}</span> : item.label}</span>
                </span>
                <span className="flex-auto" />
                {selected && <CheckIcon size="sm" className="flex-shrink-0" />}
              </button>
            );
          })
        ) : (
          <span className="px-10 py-8 text-sm text-muted">
            <Trans message="No matching values" />
          </span>
        )}
      </div>
      {edit.enabled && (
        <div className="flex-shrink-0">
          <MenuDivider />
          <div className="flex justify-end">
            <Tooltip label={<Trans message="Edit dropdown" />}>
              <IconButton size="sm" aria-label={trans(message('Edit dropdown'))} onMouseDown={event => event.preventDefault()} onClick={openEditor}>
                <EditIcon />
              </IconButton>
            </Tooltip>
          </div>
        </div>
      )}
    </PopoverSurface>
  );
}
