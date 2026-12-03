import {useEffect, useMemo, useRef, useState} from 'react';
import clsx from 'clsx';
import {message, Trans, useTrans} from '../../../i18n';
import {Button, Dialog, DialogBody, DialogFooter, DialogHeader, Menu, MenuItem, MenuTrigger, SearchField, useDialogContext} from '../../../ui';
import {useEngine} from '../../../engine/engine-context';
import {CATEGORY_LABELS, type EmojiEntry, type EmojiSection, type EmojiSet, loadEmojiSet, nativeOf, readRecentEmoji, readTone, rememberEmoji, searchEmoji, writeTone} from './emoji-data';

const EMOJI_FONT = 'emoji, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
const COLUMNS = 9;
const CELL = 38;
const TONES = [
  {hand: '✋', label: message('Default skin tone')},
  {hand: '✋🏻', label: message('Light skin tone')},
  {hand: '✋🏼', label: message('Medium-light skin tone')},
  {hand: '✋🏽', label: message('Medium skin tone')},
  {hand: '✋🏾', label: message('Medium-dark skin tone')},
  {hand: '✋🏿', label: message('Dark skin tone')},
];
const TABS: Record<string, string> = {recent: '🕘', people: '😀', nature: '🐻', foods: '🍔', activity: '⚽', places: '🚗', objects: '💡', symbols: '❤️', flags: '🏁'};

function EmojiGrid({emojis, tone, onPick, onHover}: {emojis: EmojiEntry[]; tone: number; onPick: (entry: EmojiEntry) => void; onHover: (entry: EmojiEntry | null) => void}) {
  return (
    <div className="grid" style={{gridTemplateColumns: `repeat(${COLUMNS}, ${CELL}px)`}}>
      {emojis.map(entry => (
        <button
          key={entry.id}
          type="button"
          aria-label={entry.name}
          className="flex items-center justify-center rounded-[10px] text-[22px] leading-none outline-none hover:bg-hover focus-visible:bg-hover"
          style={{width: CELL, height: CELL, fontFamily: EMOJI_FONT}}
          onClick={() => onPick(entry)}
          onMouseEnter={() => onHover(entry)}
          onFocus={() => onHover(entry)}
          onMouseLeave={() => onHover(null)}
        >
          {nativeOf(entry, tone)}
        </button>
      ))}
    </div>
  );
}

function SectionHeading({section}: {section: EmojiSection}) {
  return (
    <div className="sticky top-0 z-10 bg-paper pb-4 pt-8 text-xs font-semibold text-muted">
      <Trans {...section.label} />
    </div>
  );
}

export function EmojiDialog() {
  const {close} = useDialogContext();
  const engine = useEngine();
  const {trans} = useTrans();
  const [set, setSet] = useState<EmojiSet | null>(null);
  const [query, setQuery] = useState('');
  const [tone, setTone] = useState(readTone);
  const [hovered, setHovered] = useState<EmojiEntry | null>(null);
  const [active, setActive] = useState('');
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    void loadEmojiSet().then(loaded => live && setSet(loaded));
    return () => {
      live = false;
    };
  }, []);

  const sections = useMemo<EmojiSection[]>(() => {
    if (!set) return [];
    const recent = readRecentEmoji().flatMap(id => set.byId.get(id) ?? []);
    return recent.length ? [{id: 'recent', label: CATEGORY_LABELS.recent, emojis: recent}, ...set.sections] : set.sections;
  }, [set]);

  const results = useMemo(() => (set && query.trim() ? searchEmoji(set, query) : null), [set, query]);

  const pick = (entry: EmojiEntry) => {
    rememberEmoji(entry.id);
    void engine.client.call('asc_AddText', nativeOf(entry, tone));
    close();
  };

  const jump = (id: string) => {
    setQuery('');
    setActive(id);
    requestAnimationFrame(() => scroller.current?.querySelector<HTMLElement>(`[data-section="${id}"]`)?.scrollIntoView({block: 'start'}));
  };

  const onScroll = () => {
    const box = scroller.current;
    if (!box || results) return;
    const top = box.getBoundingClientRect().top;
    let current = sections[0]?.id ?? '';
    box.querySelectorAll<HTMLElement>('[data-section]').forEach(node => {
      if (node.getBoundingClientRect().top - top <= 8) current = node.dataset.section!;
    });
    setActive(current);
  };

  return (
    <Dialog size="w-[420px]">
      <DialogHeader>
        <Trans message="Emoji" />
      </DialogHeader>
      <DialogBody>
        <div className="flex items-center gap-8">
          <SearchField className="min-w-0 flex-auto" value={query} onChange={setQuery} placeholder={trans(message('Search emoji'))} autoFocus />
          <MenuTrigger
            placement="bottom-end"
            onItemSelected={value => {
              setTone(Number(value));
              writeTone(Number(value));
            }}
          >
            <button
              type="button"
              aria-label={trans(message('Skin tone'))}
              className="flex h-40 w-40 flex-shrink-0 items-center justify-center rounded-xl text-[20px] leading-none outline-none hover:bg-hover focus-visible:bg-hover"
              style={{fontFamily: EMOJI_FONT}}
            >
              {TONES[tone].hand}
            </button>
            <Menu>
              {TONES.map((item, index) => (
                <MenuItem
                  key={index}
                  value={index}
                  startIcon={
                    <span className="text-[18px] leading-none" style={{fontFamily: EMOJI_FONT}}>
                      {item.hand}
                    </span>
                  }
                >
                  <Trans {...item.label} />
                </MenuItem>
              ))}
            </Menu>
          </MenuTrigger>
        </div>
        <div className="mt-10 flex justify-between" role="tablist">
          {sections.map(section => (
            <button
              key={section.id}
              type="button"
              role="tab"
              aria-selected={!results && active === section.id}
              aria-label={trans(section.label)}
              className={clsx(
                'flex h-32 w-32 items-center justify-center rounded-[10px] text-[17px] leading-none outline-none focus-visible:bg-hover',
                !results && active === section.id ? 'bg-selected' : 'opacity-70 hover:bg-hover hover:opacity-100',
              )}
              style={{fontFamily: EMOJI_FONT}}
              onClick={() => jump(section.id)}
            >
              {TABS[section.id] ?? '•'}
            </button>
          ))}
        </div>
        <div ref={scroller} onScroll={onScroll} className="docs-scrollbar mt-6 h-[300px] overflow-y-auto overflow-x-hidden">
          {!set ? null : results ? (
            results.length ? (
              <EmojiGrid emojis={results} tone={tone} onPick={pick} onHover={setHovered} />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-muted">
                <Trans message="No emoji found" />
              </div>
            )
          ) : (
            sections.map(section => (
              <section key={section.id} data-section={section.id} style={{contentVisibility: 'auto', containIntrinsicSize: `auto ${Math.ceil(section.emojis.length / COLUMNS) * CELL + 30}px`}}>
                <SectionHeading section={section} />
                <EmojiGrid emojis={section.emojis} tone={tone} onPick={pick} onHover={setHovered} />
              </section>
            ))
          )}
        </div>
      </DialogBody>
      <DialogFooter
        startAction={
          <div className="flex min-w-0 items-center gap-8 text-sm text-muted">
            {hovered && (
              <>
                <span className="text-[20px] leading-none" style={{fontFamily: EMOJI_FONT}}>
                  {nativeOf(hovered, tone)}
                </span>
                <span className="truncate">{hovered.name}</span>
              </>
            )}
          </div>
        }
      >
        <Button onClick={() => close()}>
          <Trans message="Close" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
