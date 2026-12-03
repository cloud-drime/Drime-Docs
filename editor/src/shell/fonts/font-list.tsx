import {KeyboardEvent, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore} from 'react';
import {createPortal} from 'react-dom';
import clsx from 'clsx';
import {useVirtualizer} from '@tanstack/react-virtual';
import {CaretRightIcon, CheckIcon, StarFilledIcon, StarIcon} from '@drime-docs/icons';
import {MENU_PANEL_PADDING, MENU_PANEL_RADIUS, MENU_ROW_RADIUS, mergeRefs, PillTabs, SearchField, useAnchoredPanel, useScrollFade} from '../../ui';
import {message, Trans, useTrans} from '../../i18n';
import {useEngine, EngineHandle} from '../../engine/engine-context';
import {faceLabel, FontCategory, FontFace, FontFamily, fontKey, FontModel, useFontModel} from './font-catalogue';
import {firstFontFamily, MissingFontMarker} from './missing-font';

export {useFontCatalogue} from './font-catalogue';

interface FontChoice {
  name: string;
  bold?: boolean;
  italic?: boolean;
}

const RECENT_KEY = 'docs.recentFonts.v1';
const FAVORITES_KEY = 'docs.favoriteFonts.v1';
const MAX_RECENT = 5;
const PREVIEW_HEIGHT = 28;

function readNames(key: string): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(stored) ? stored.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

const readRecent = () => readNames(RECENT_KEY);

export function pushRecentFont(name: string) {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify([name, ...readRecent().filter(item => item !== name)].slice(0, MAX_RECENT)));
  } catch {}
}

let favorites: readonly string[] = readNames(FAVORITES_KEY);
const favoriteListeners = new Set<() => void>();

function subscribeFavorites(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== FAVORITES_KEY) return;
    favorites = readNames(FAVORITES_KEY);
    listener();
  };
  favoriteListeners.add(listener);
  window.addEventListener('storage', onStorage);
  return () => {
    favoriteListeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

function toggleFavoriteFont(family: string) {
  favorites = favorites.includes(family) ? favorites.filter(name => name !== family) : [...favorites, family];
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
  } catch {}
  favoriteListeners.forEach(listener => listener());
}

const useFavoriteFonts = () => useSyncExternalStore(subscribeFavorites, () => favorites);

class PreviewStore {
  private images = new Map<string, string | null>();
  private pending = new Set<string>();
  private listeners = new Set<() => void>();
  private flushing = false;

  constructor(private readonly engine: EngineHandle) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  get(slug: string) {
    return this.images.get(slug);
  }

  request(slug: string) {
    if (this.images.has(slug) || this.pending.has(slug)) return;
    this.pending.add(slug);
    if (this.flushing) return;
    this.flushing = true;
    window.setTimeout(() => {
      this.flushing = false;
      const batch = [...this.pending];
      void this.engine.client
        .host<Record<string, string | null>>('fontPreviews', batch)
        .catch(() => null)
        .then(result => {
          batch.forEach(item => {
            this.pending.delete(item);
            this.images.set(item, result?.[item] ?? null);
          });
          this.listeners.forEach(listener => listener());
        });
    }, 16);
  }
}

const stores = new WeakMap<EngineHandle, PreviewStore>();

function previewStore(engine: EngineHandle) {
  let store = stores.get(engine);
  if (!store) {
    store = new PreviewStore(engine);
    stores.set(engine, store);
  }
  return store;
}

function FontPreview({family, row, label, className}: {family: FontFamily; row: number; label: string; className?: string}) {
  const engine = useEngine();
  const store = previewStore(engine);
  const image = useSyncExternalStore(store.subscribe, () => (family.slug ? store.get(family.slug) : null));
  useEffect(() => {
    if (family.slug) store.request(family.slug);
  }, [store, family.slug]);
  const rows = family.faces.length + 1;
  if (!image) return <span className={clsx('block truncate text-sm', className)}>{label}</span>;
  return (
    <span aria-hidden className={clsx('block overflow-hidden', className)} style={{height: PREVIEW_HEIGHT}}>
      <img
        src={image}
        alt=""
        draggable={false}
        className="pointer-events-none max-w-none select-none dark:invert"
        style={{height: rows * PREVIEW_HEIGHT, transform: `translateY(${-row * PREVIEW_HEIGHT}px)`}}
      />
    </span>
  );
}

type Category = FontCategory | 'all' | 'favorites';

const CATEGORIES: {key: Category; label: ReturnType<typeof message>}[] = [
  {key: 'all', label: message('All')},
  {key: 'favorites', label: message('My fonts')},
  {key: 'sans-serif', label: message('Sans')},
  {key: 'serif', label: message('Serif')},
  {key: 'display', label: message('Display')},
  {key: 'handwriting', label: message('Script')},
  {key: 'monospace', label: message('Mono')},
];

type Row =
  | {kind: 'heading'; label: 'favorites' | 'recent' | 'popular' | 'all' | 'compatible'}
  | {kind: 'family'; family: FontFamily; face?: FontFace; alias?: string}
  | {kind: 'missing'; name: string};

const ROW_HEIGHT = 36;
const HEADING_HEIGHT = 28;

function starredFamilies(model: FontModel, starred: readonly string[]) {
  return starred
    .map(name => model.byName.get(fontKey(name))?.family)
    .filter((family): family is FontFamily => !!family)
    .sort((a, b) => a.family.localeCompare(b.family));
}

function searchRows(model: FontModel, query: string, category: Category, starred: readonly string[]): Row[] {
  const needle = fontKey(query);
  const inCategory = (family: FontFamily) => category === 'all' || (category === 'favorites' ? starred.includes(family.family) : family.category === category);
  const compatible: Row[] = [];
  const seen = new Set<FontFamily>();
  model.aliases.forEach(alias => {
    if (!alias.key.startsWith(needle) && !(needle.length >= alias.key.length && needle.startsWith(alias.key))) return;
    alias.families.forEach(family => {
      if (seen.has(family) || !inCategory(family)) return;
      seen.add(family);
      compatible.push({kind: 'family', family, alias: alias.label});
    });
  });
  const scored: {row: Row; score: number}[] = [];
  model.families.forEach(family => {
    if (seen.has(family) || !inCategory(family)) return;
    const key = fontKey(family.family);
    if (key.includes(needle)) {
      scored.push({row: {kind: 'family', family}, score: (key.startsWith(needle) ? 0 : 1e6) + family.rank});
    } else if (needle.startsWith(key)) {
      const face = family.faces.find(item => fontKey(item.name) === needle) ?? family.faces.find(item => fontKey(`${family.family} ${faceLabel(model, item)}`) === needle);
      if (face) scored.push({row: {kind: 'family', family, face}, score: -1});
    }
  });
  const found = scored.sort((a, b) => a.score - b.score).map(item => item.row);
  return compatible.length ? [{kind: 'heading', label: 'compatible'}, ...compatible, ...(found.length ? [{kind: 'heading' as const, label: 'all' as const}, ...found] : [])] : found;
}

function browseRows(model: FontModel, category: Category, recent: string[], value: string, starred: readonly string[]): Row[] {
  if (category === 'favorites') return starredFamilies(model, starred).map(family => ({kind: 'family', family}));
  const sorted = [...model.families].sort((a, b) => a.rank - b.rank || a.family.localeCompare(b.family));
  if (category !== 'all') return sorted.filter(family => family.category === category).map(family => ({kind: 'family', family}));
  const rows: Row[] = [];
  const current = value ? model.byName.get(fontKey(firstFontFamily(value))) ?? model.byDocumentName.get(fontKey(firstFontFamily(value))) : undefined;
  if (value && model.ready && !current) rows.push({kind: 'missing', name: value});
  const favoriteRows = starredFamilies(model, starred);
  if (favoriteRows.length) rows.push({kind: 'heading', label: 'favorites'}, ...favoriteRows.map(family => ({kind: 'family' as const, family})));
  const recentRows = recent
    .map(name => model.byName.get(fontKey(name)))
    .filter((hit): hit is NonNullable<typeof hit> => !!hit)
    .map(hit => ({kind: 'family' as const, family: hit.family, face: hit.face === hit.family.regular ? undefined : hit.face}));
  if (recentRows.length) rows.push({kind: 'heading', label: 'recent'}, ...recentRows);
  const popular = sorted.filter(family => family.curated);
  if (popular.length) rows.push({kind: 'heading', label: 'popular'}, ...popular.map(family => ({kind: 'family' as const, family})));
  const rest = sorted.filter(family => !family.curated);
  if (rest.length) rows.push({kind: 'heading', label: 'all'}, ...rest.map(family => ({kind: 'family' as const, family})));
  return rows;
}

const HEADINGS = {
  favorites: message('My fonts'),
  recent: message('Recent fonts'),
  popular: message('Popular'),
  all: message('All fonts'),
  compatible: message('Compatible fonts'),
};

export function FontList({
  value,
  bold,
  italic,
  onPick,
  onPickUnknown,
  height = 340,
}: {
  value: string;
  bold?: boolean;
  italic?: boolean;
  onPick: (choice: FontChoice) => void;
  onPickUnknown?: (name: string) => void;
  height?: number;
}) {
  const {trans} = useTrans();
  const model = useFontModel();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category>('all');
  const scrollRef = useRef<HTMLDivElement>(null);
  const fade = useScrollFade<HTMLDivElement>();
  const inputRef = useRef<HTMLInputElement>(null);
  const [recent] = useState(readRecent);
  const starred = useFavoriteFonts();
  const [listed, setListed] = useState(starred);
  const [weights, setWeights] = useState<{index: number; anchor: HTMLElement} | null>(null);
  const currentKey = fontKey(firstFontFamily(value));
  const current = model.byName.get(currentKey) ?? model.byDocumentName.get(currentKey);

  const rows = useMemo<Row[]>(
    () => (query.trim() ? searchRows(model, query.trim(), category, listed) : browseRows(model, category, recent, value, listed)),
    [model, query, category, recent, value, listed],
  );

  const [active, setActive] = useState(-1);

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: index => (rows[index].kind === 'heading' ? HEADING_HEIGHT : ROW_HEIGHT),
    overscan: 8,
  });

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    setWeights(null);
    const index = query.trim()
      ? rows.findIndex(row => row.kind === 'family')
      : rows.findIndex(row => row.kind === 'missing' || (row.kind === 'family' && !row.face && row.family === current?.family));
    setActive(index);
    if (index >= 0 && !query.trim()) virtualizer.scrollToIndex(index, {align: 'center'});
    else virtualizer.scrollToOffset(0);
  }, [rows]);

  const pickRow = (row: Row) => {
    if (row.kind === 'family') {
      const face = row.face ?? row.family.regular;
      onPick(row.face ? {name: face.name, bold: face.bold, italic: face.italic} : {name: face.name});
    } else if (row.kind === 'missing') onPickUnknown?.(row.name);
  };

  const openWeights = (index: number) => {
    const row = rows[index];
    if (row?.kind !== 'family' || row.family.faces.length < 2) return;
    const anchor = scrollRef.current?.querySelector<HTMLElement>(`[data-row="${index}"]`);
    if (anchor) setWeights({index, anchor});
  };

  const move = (delta: number) => {
    if (!rows.length) return;
    let next = active;
    for (let step = 0; step < rows.length; step++) {
      next = (next + delta + rows.length) % rows.length;
      if (rows[next].kind !== 'heading') break;
    }
    setWeights(null);
    setActive(next);
    virtualizer.scrollToIndex(next, {align: 'auto'});
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      move(1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      move(-1);
    } else if (event.key === 'ArrowRight' && active >= 0 && (event.currentTarget.selectionStart ?? 0) >= event.currentTarget.value.length) {
      event.preventDefault();
      openWeights(active);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const row = rows[active];
      if (row && row.kind !== 'heading') pickRow(row);
      else {
        const typed = query.trim();
        if (!typed) return;
        const known = model.byName.get(fontKey(typed));
        if (known) onPick({name: known.face.name});
        else onPickUnknown?.(typed);
      }
    }
  };

  const weightRow = weights ? rows[weights.index] : null;

  return (
    <div className="flex flex-col gap-8" data-font-picker>
      <SearchField size="sm" value={query} onChange={setQuery} placeholder={trans(message('Find font'))} inputRef={inputRef} onKeyDown={onKeyDown} />
      <PillTabs
        size="sm"
        fullWidth
        wrap
        aria-label={trans(message('Font category'))}
        items={CATEGORIES.map(item => ({key: item.key, label: <Trans {...item.label} />}))}
        value={category}
        onChange={key => {
          setListed(starred);
          setCategory(key);
          inputRef.current?.focus();
        }}
      />
      <div
        ref={mergeRefs(scrollRef, fade)}
        role="listbox"
        tabIndex={-1}
        className="docs-scrollbar docs-scroll-fade overflow-y-auto"
        style={{height}}
        onScroll={() => {
          if (!weights) return;
          const list = scrollRef.current?.getBoundingClientRect();
          const row = weights.anchor.isConnected ? weights.anchor.getBoundingClientRect() : null;
          if (!list || !row || row.bottom < list.top || row.top > list.bottom) setWeights(null);
        }}
      >
        {!rows.length && (
          <div className="px-10 py-12 text-sm text-muted" data-font-empty={category}>
            {category === 'favorites' && !query.trim() ? <Trans message="Star fonts to find them here" /> : <Trans message="No fonts found" />}
          </div>
        )}
        <div className="relative w-full" style={{height: virtualizer.getTotalSize()}}>
          {virtualizer.getVirtualItems().map(item => {
            const row = rows[item.index];
            const style = {position: 'absolute' as const, top: 0, left: 0, width: '100%', height: item.size, transform: `translateY(${item.start}px)`};
            if (row.kind === 'heading') {
              return (
                <div key={item.key} style={style} data-font-heading={row.label} className="flex items-end px-10 pb-4 text-xs text-muted">
                  <Trans {...HEADINGS[row.label]} />
                </div>
              );
            }
            if (row.kind === 'missing') {
              return (
                <div key={item.key} style={style} data-row={item.index} className={clsx('flex items-center gap-6 px-10 text-sm', MENU_ROW_RADIUS, item.index === active && 'bg-hover')}>
                  <span className="min-w-0 truncate">{firstFontFamily(row.name)}</span>
                  <MissingFontMarker name={row.name} className="h-16 w-16 text-muted" />
                  <CheckIcon size="sm" className="ml-auto flex-shrink-0" />
                </div>
              );
            }
            const {family, face} = row;
            const isCurrent = current?.family === family && (!face || face === current.face);
            const several = family.faces.length > 1 && !face;
            const open = weights?.index === item.index;
            const isStarred = starred.includes(family.family);
            return (
              <div
                key={item.key}
                style={style}
                data-row={item.index}
                className={clsx('group flex items-center pr-6', MENU_ROW_RADIUS, item.index === active || open ? 'bg-hover' : 'hover:bg-hover')}
              >
                <button
                  type="button"
                  role="option"
                  aria-selected={isCurrent}
                  aria-label={face ? `${family.family} ${faceLabel(model, face)}` : family.family}
                  data-font={face ? face.name : family.family}
                  data-font-family={family.family}
                  className="flex h-full min-w-0 flex-auto items-center gap-8 pl-10 pr-4 outline-none"
                  onMouseEnter={() => {
                    setActive(item.index);
                    if (weights && !open) setWeights(null);
                  }}
                  onMouseDown={event => event.preventDefault()}
                  onClick={() => pickRow(row)}
                >
                  <span className="min-w-0 flex-auto overflow-hidden text-left">
                    <FontPreview family={family} row={face ? face.row : 0} label={face ? `${family.family} ${faceLabel(model, face)}` : family.family} />
                  </span>
                  {face && <span className="flex-shrink-0 text-xs text-muted">{faceLabel(model, face)}</span>}
                  {row.alias && (
                    <span className="flex-shrink-0 text-xs text-muted">
                      <Trans message="Like :font" values={{font: row.alias}} />
                    </span>
                  )}
                  {isCurrent && <CheckIcon size="sm" className="flex-shrink-0" />}
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  aria-pressed={isStarred}
                  aria-label={trans(isStarred ? message('Remove from my fonts') : message('Add to my fonts'))}
                  data-font-star={family.family}
                  className={clsx(
                    'flex h-full w-28 flex-shrink-0 items-center justify-center outline-none transition-colors',
                    isStarred ? 'text-[#f5b400]' : 'text-muted hover:text-main',
                    isStarred || item.index === active ? 'opacity-100' : 'opacity-0 group-hover:opacity-100',
                  )}
                  onMouseEnter={() => {
                    setActive(item.index);
                    if (weights && !open) setWeights(null);
                  }}
                  onMouseDown={event => event.preventDefault()}
                  onClick={() => toggleFavoriteFont(family.family)}
                >
                  {isStarred ? <StarFilledIcon size="sm" /> : <StarIcon size="sm" />}
                </button>
                {several ? (
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label={trans(message('Weights of :font', {values: {font: family.family}}))}
                    aria-expanded={open}
                    data-font-weights={family.family}
                    className={clsx('flex h-full w-28 flex-shrink-0 items-center justify-center outline-none transition-colors', open ? 'text-main' : 'text-muted hover:text-main')}
                    onMouseEnter={() => {
                      setActive(item.index);
                      openWeights(item.index);
                    }}
                    onMouseDown={event => event.preventDefault()}
                    onClick={() => openWeights(item.index)}
                  >
                    <CaretRightIcon size="sm" />
                  </button>
                ) : (
                  <span aria-hidden className="w-28 flex-shrink-0" />
                )}
              </div>
            );
          })}
        </div>
      </div>
      {weights && weightRow?.kind === 'family' && (
        <WeightFlyout
          anchor={weights.anchor}
          model={model}
          family={weightRow.family}
          value={current?.family === weightRow.family ? current.face.name : null}
          bold={!!bold}
          italic={!!italic}
          onPick={face => onPick({name: face.name, bold: face.bold, italic: face.italic})}
          onClose={() => {
            setWeights(null);
            inputRef.current?.focus();
          }}
        />
      )}
    </div>
  );
}

function WeightFlyout({
  anchor,
  model,
  family,
  value,
  bold,
  italic,
  onPick,
  onClose,
}: {
  anchor: HTMLElement;
  model: FontModel;
  family: FontFamily;
  value: string | null;
  bold: boolean;
  italic: boolean;
  onPick: (face: FontFace) => void;
  onClose: () => void;
}) {
  const {refs, floatingStyles, isPositioned} = useAnchoredPanel({placement: 'right-start', fallbackPlacements: ['left-start'], offset: {mainAxis: 10, alignmentAxis: -6}});
  const fade = useScrollFade<HTMLDivElement>();
  const listRef = useRef<HTMLDivElement>(null);
  const faces = useMemo(() => [...family.faces].sort((a, b) => a.weight - b.weight || Number(a.italic) - Number(b.italic)), [family]);
  const [active, setActive] = useState(() => Math.max(0, faces.findIndex(face => face.name === value && face.italic === italic && (face.weight !== 700 || face.bold === bold))));

  useLayoutEffect(() => {
    refs.setReference(anchor);
  }, [anchor, refs]);

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        event.stopPropagation();
        setActive(index => (index + (event.key === 'ArrowDown' ? 1 : -1) + faces.length) % faces.length);
      } else if (event.key === 'Enter') {
        event.preventDefault();
        event.stopPropagation();
        onPick(faces[active]);
      } else if (event.key === 'ArrowLeft' || event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [faces, active, onPick, onClose]);

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-face-index="${active}"]`)?.scrollIntoView({block: 'nearest'});
  }, [active]);

  return createPortal(
    <div
      ref={mergeRefs(refs.setFloating, fade, listRef)}
      role="listbox"
      aria-label={family.family}
      data-font-weights-panel={family.family}
      data-state={isPositioned ? 'open' : undefined}
      className={clsx('docs-panel docs-scrollbar docs-scroll-fade z-popover min-w-[220px] overflow-y-auto border border-divider bg-paper shadow-xl', MENU_PANEL_RADIUS, MENU_PANEL_PADDING)}
      style={{...floatingStyles, maxHeight: 360, visibility: isPositioned ? undefined : 'hidden'}}
      onMouseDown={event => event.preventDefault()}
    >
      {faces.map((face, index) => {
        const checked = face.name === value && face.italic === italic && (face.weight !== 700 || face.bold === bold);
        return (
          <button
            key={`${face.name}${face.italic}`}
            type="button"
            role="option"
            aria-selected={checked}
            data-face-index={index}
            data-font-face={`${face.name}${face.italic ? ' Italic' : ''}`}
            className={clsx('flex h-36 w-full items-center gap-12 px-10 text-left outline-none', MENU_ROW_RADIUS, index === active ? 'bg-hover' : 'hover:bg-hover')}
            onMouseEnter={() => setActive(index)}
            onClick={() => onPick(face)}
          >
            <span className="min-w-0 flex-auto overflow-hidden">
              <FontPreview family={family} row={face.row} label={faceLabel(model, face)} />
            </span>
            {checked && <CheckIcon size="sm" className="flex-shrink-0" />}
          </button>
        );
      })}
    </div>,
    document.body,
  );
}
