import {KeyboardEvent, useMemo, useRef, useState} from 'react';
import {message, type MessageDescriptor, Trans, useTrans} from '../i18n';
import {SearchField} from '../ui';
import type {MenuNode} from '../commands/command';
import {useCommand} from '../commands/command-context';
import {MENU_ROW} from '../shell/menus/menu-rows';
import type {OfficeMenu} from '../shell/menus/office-menubar';
import {useExtensionCommandLabel, useExtensionMenus} from '../shell/editor-extensions';

export const MENU_SEARCH = 'help.search-menus';

const LIMIT = 10;

interface Entry {
  id: string;
  value?: unknown;
  label?: MessageDescriptor;
  path: MessageDescriptor[];
}

function collect(nodes: MenuNode[], path: MessageDescriptor[], out: Entry[]) {
  nodes.forEach(node => {
    if (node.type === 'command') out.push({id: node.id, value: node.value, label: node.label, path});
    else if (node.type === 'submenu') collect(node.items, [...path, node.label], out);
  });
}

function ResultRow({entry, labelOf, close}: {entry: Entry; labelOf: (id: string) => MessageDescriptor | undefined; close: () => void}) {
  const {enabled, label, icon, run} = useCommand(entry.id);
  const {trans} = useTrans();
  return (
    <button
      type="button"
      role="menuitem"
      disabled={!enabled}
      className={MENU_ROW}
      onClick={() => {
        close();
        run(entry.value);
      }}
    >
      <span className="flex h-20 w-20 flex-shrink-0 items-center justify-center">{icon}</span>
      <span className="min-w-0 flex-auto truncate">
        <Trans {...(entry.label ?? label ?? labelOf(entry.id)!)} />
      </span>
      <span className="max-w-[45%] flex-shrink-0 truncate pl-16 text-xs text-muted">{entry.path.map(part => trans(part)).join(' › ')}</span>
    </button>
  );
}

export const searchWords = (text: string) => text.split(/[^\p{L}\p{N}]+/u);

export function matchingEntries<T extends {text: string; words: string[]}>(entries: T[], query: string, limit = LIMIT): T[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  const found = entries.filter(item => terms.every(term => item.text.includes(term)));
  const startsWord = (item: T) => terms.every(term => item.words.some(word => word.startsWith(term)));
  return [...found.filter(startsWord), ...found.filter(item => !startsWord(item))].slice(0, limit);
}

function MenuSearch({menus, labelOf, close}: {menus: () => OfficeMenu[]; labelOf: (id: string) => MessageDescriptor | undefined; close: () => void}) {
  const {trans} = useTrans();
  const [query, setQuery] = useState('');
  const results = useRef<HTMLDivElement>(null);

  const all = useExtensionMenus(menus());
  const extensionLabel = useExtensionCommandLabel();
  const entries = useMemo(() => {
    const out: Entry[] = [];
    all.forEach(menu => collect(menu.items, [menu.label], out));
    return out.flatMap(entry => {
      const label = entry.label ?? labelOf(entry.id) ?? extensionLabel(entry.id);
      if (entry.id === MENU_SEARCH || !label) return [];
      const text = [label, ...entry.path].map(part => `${trans(part)} ${part.message}`).join(' ').toLowerCase();
      return [{entry, text, words: searchWords(text)}];
    });
  }, [all, labelOf, extensionLabel, trans]);

  const matches = matchingEntries(entries, query);

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') return;
    event.stopPropagation();
    const first = results.current?.querySelector<HTMLButtonElement>('button:not(:disabled)');
    if (event.key === 'ArrowDown' && first) {
      event.preventDefault();
      first.focus();
    } else if (event.key === 'Enter' && first) {
      event.preventDefault();
      first.click();
    }
  };

  return (
    <div data-menu-search className="pb-4">
      <SearchField size="sm" value={query} onChange={setQuery} placeholder={trans(message('Search the menus'))} onKeyDown={onKeyDown} />
      {query.trim() !== '' && (
        <div ref={results} className="pt-4">
          {matches.length ? (
            matches.map(({entry}, index) => <ResultRow key={`${entry.id}${index}`} entry={entry} labelOf={id => labelOf(id) ?? extensionLabel(id)} close={close} />)
          ) : (
            <div className="px-10 py-8 text-sm text-muted">
              <Trans message="No results" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function withMenuSearch(menus: OfficeMenu[], labelOf: (id: string) => MessageDescriptor | undefined): OfficeMenu[] {
  const all = () => menus;
  const node: MenuNode = {type: 'custom', id: MENU_SEARCH, render: close => <MenuSearch menus={all} labelOf={labelOf} close={close} />};
  return menus.map(menu => (menu.id === 'help' ? {...menu, items: [node, {type: 'separator'}, ...menu.items]} : menu));
}

export function openMenuSearch() {
  const trigger = document.querySelector<HTMLElement>('[data-menubar-trigger="help"]');
  if (!trigger) return;
  if (trigger.getAttribute('aria-expanded') !== 'true') trigger.click();
  requestAnimationFrame(() => requestAnimationFrame(() => document.querySelector<HTMLInputElement>('[data-menu-search] input')?.focus()));
}
