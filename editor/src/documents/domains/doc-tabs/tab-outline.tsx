import {useEffect, useMemo, useRef, useState} from 'react';
import clsx from 'clsx';
import {ChevronDownIcon} from '@drime-docs/icons';
import {message, Trans, useTrans} from '../../../i18n';
import {ActionContextMenu, ActionItem} from '../../../shell/menus/action-menu';
import {useEditorMode} from '../../../commands/command-context';
import {useEngine, useEngineEvent} from '../../../engine/engine-context';
import {copyPlaceLink, showPlace} from '../../../shell/place-url';
import {copyHeadingLink} from '../navigation/heading-place';

interface OutlineItem {
  index: number;
  level: number;
  text: string;
  hasParent: boolean;
  hasSubItems: boolean;
  isEmpty: boolean;
  isNotHeader: boolean;
}

export interface Outline {
  items: OutlineItem[];
  current: number;
}

export type FontSize = 'small' | 'medium' | 'large';

export interface OutlinePreferences {
  wrap: boolean;
  fontSize: FontSize;
}

export const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const EMPTY: Outline = {items: [], current: -1};
const FONT_CLASS: Record<FontSize, string> = {small: 'text-xs', medium: 'text-sm', large: 'text-base'};

function relativeLevels(all: OutlineItem[]): OutlineItem[] {
  const items = all.filter(item => !item.isEmpty && !item.isNotHeader && item.text.trim());
  const base = items.reduce((low, item) => Math.min(low, item.level), Infinity);
  return items.map((item, at) => ({
    ...item,
    level: item.level - (Number.isFinite(base) ? base : 0),
    hasSubItems: at + 1 < items.length && items[at + 1].level > item.level,
  }));
}

function visibleItems(items: OutlineItem[], collapsed: Set<number>): OutlineItem[] {
  const visible: OutlineItem[] = [];
  let hiddenBelow = Infinity;
  for (const item of items) {
    if (item.level > hiddenBelow) continue;
    hiddenBelow = Infinity;
    visible.push(item);
    if (collapsed.has(item.index)) hiddenBelow = item.level;
  }
  return visible;
}

export function collapsedForLevel(items: OutlineItem[], level: number): Set<number> {
  const collapsed = new Set<number>();
  items.forEach((item, position) => {
    if (item.hasSubItems && items[position + 1].level > level) collapsed.add(item.index);
  });
  return collapsed;
}

export function expandedLevel(items: OutlineItem[], collapsed: Set<number>): number | null {
  return (
    LEVELS.find(level => {
      const expected = collapsedForLevel(items, level - 1);
      return expected.size === collapsed.size && [...expected].every(index => collapsed.has(index));
    }) ?? null
  );
}

export function useTabOutline(active: string | null, tabCount: number) {
  const engine = useEngine();
  const [outline, setOutline] = useState<Outline>(EMPTY);
  const turn = useRef(0);

  const load = () => {
    const at = ++turn.current;
    void engine.client
      .host<Outline>('docTabsOutline')
      .then(next => {
        if (at === turn.current) setOutline({items: relativeLevels(next.items), current: next.current});
      })
      .catch(() => {});
  };

  useEffect(() => {
    let mounted = true;
    void engine.client
      .host('outlineShow')
      .then(() => mounted && load())
      .catch(() => {});
    return () => {
      mounted = false;
      void engine.client.host('outlineHide').catch(() => {});
    };
  }, [engine]);

  useEffect(load, [active, tabCount]);
  useEngineEvent('docs:outline', load);
  useEngineEvent('docs:outline-position', (index: number | null) => setOutline(previous => ({...previous, current: index ?? -1})));
  return outline;
}

export function TabOutline({outline, collapsed, onToggle, onExpandAll, onCollapseAll, onLevel, preferences}: {
  outline: Outline;
  collapsed: Set<number>;
  onToggle: (index: number) => void;
  onExpandAll: () => void;
  onCollapseAll: () => void;
  onLevel: (level: number) => void;
  preferences: OutlinePreferences;
}) {
  const engine = useEngine();
  const {trans} = useTrans();
  const editing = useEditorMode() !== 'view';
  const [menu, setMenu] = useState<{position: {x: number; y: number}; item: OutlineItem} | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const items = useMemo(() => visibleItems(outline.items, collapsed), [outline.items, collapsed]);
  const currentLevel = useMemo(() => expandedLevel(outline.items, collapsed), [outline.items, collapsed]);

  useEffect(() => {
    listRef.current?.querySelector('[data-current="true"]')?.scrollIntoView({block: 'nearest'});
  }, [outline.current, items]);

  const act = (action: string, index: number) => {
    void engine.client.host('outlineAction', action, index).catch(error => console.error(error));
    engine.focus();
  };

  const contextItems = (): ActionItem[] => {
    const rows: ActionItem[] = [];
    if (editing) {
      rows.push({key: 'promote', label: message('Promote')}, {key: 'demote', label: message('Demote')});
      rows.push({key: 'before', label: message('New heading before'), dividerBefore: true});
      rows.push({key: 'after', label: message('New heading after')});
      rows.push({key: 'subheading', label: message('New subheading')});
    }
    rows.push({key: 'select', label: message('Select content'), dividerBefore: editing});
    rows.push({key: 'copy-link', label: message('Copy link to heading'), dividerBefore: true});
    rows.push(
      {key: 'expand', label: message('Expand all'), dividerBefore: true},
      {key: 'collapse', label: message('Collapse all')},
      {
        key: 'level',
        label: message('Expand to level'),
        submenu: LEVELS.map(level => ({key: `level:${level}`, label: message('Level :number', {values: {number: level}}), checked: level === currentLevel})),
      },
    );
    return rows;
  };

  const onContextSelect = (key: string) => {
    const item = menu?.item;
    if (!item) return;
    if (key === 'expand') onExpandAll();
    else if (key === 'collapse') onCollapseAll();
    else if (key.startsWith('level:')) onLevel(Number(key.slice(6)));
    else if (key === 'copy-link') copyHeadingLink(engine, item.index);
    else act(key, item.index);
  };

  if (!outline.items.length) {
    return (
      <p className="mb-6 mt-4 pl-[40px] pr-12 text-xs leading-5 text-muted">
        <Trans message="Headings you add to the document appear here." />
      </p>
    );
  }

  return (
    <div ref={listRef} role="group" aria-label={trans(message('Headings'))} className="relative mb-8 ml-[19px] mt-4 flex flex-col gap-[2px] border-l border-divider pl-[9px]">
      {items.map(item => (
        <div
          key={item.index}
          role="treeitem"
          aria-level={item.level + 2}
          aria-selected={item.index === outline.current}
          aria-expanded={item.hasSubItems ? !collapsed.has(item.index) : undefined}
          data-current={item.index === outline.current}
          className={clsx('relative flex min-h-[32px] items-start gap-4 rounded-[10px] pr-8', item.index === outline.current ? 'bg-selected' : 'hover:bg-hover')}
          style={{paddingLeft: 4 + item.level * 16}}
          onContextMenu={event => {
            event.preventDefault();
            setMenu({position: {x: event.clientX, y: event.clientY}, item});
          }}
        >
          {item.hasSubItems ? (
            <button
              type="button"
              aria-label={trans(collapsed.has(item.index) ? message('Expand') : message('Collapse'))}
              className="flex h-32 w-[22px] flex-shrink-0 items-center justify-center rounded-md text-muted hover:text-main"
              onClick={() => onToggle(item.index)}
            >
              <ChevronDownIcon size="xs" className={clsx('transition-transform', collapsed.has(item.index) && '-rotate-90')} />
            </button>
          ) : (
            <span className="w-[22px] flex-shrink-0" />
          )}
          <button
            type="button"
            className={clsx(
              'min-w-0 flex-auto py-[6px] text-left leading-5',
              FONT_CLASS[preferences.fontSize],
              preferences.wrap ? 'break-words' : 'truncate',
              item.index === outline.current ? 'font-medium text-main' : 'text-muted',
            )}
            onClick={() => {
              act('goto', item.index);
              showPlace({}, {});
            }}
          >
            {item.text}
          </button>
        </div>
      ))}
      <ActionContextMenu position={menu?.position ?? null} items={menu ? contextItems() : []} onSelect={onContextSelect} onClose={() => setMenu(null)} />
    </div>
  );
}

export const copyTabLink = (id: string) => copyPlaceLink({}, {bookmark: `id.${id}`});
