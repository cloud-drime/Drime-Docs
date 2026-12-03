import {useEffect, useMemo, useRef, useState} from 'react';
import clsx from 'clsx';
import {useVirtualizer} from '@tanstack/react-virtual';
import {Button, Dialog, DialogBody, DialogFooter, DialogHeader, Option, PillTabs, type PrimitiveValue, Select, TextField, useDialogContext} from '../ui';
import {message, Trans} from '../i18n';
import {useEngine} from '../engine/engine-context';
import {TabPane} from '../shell/engine-dialog';

interface FontEntry {
  name: string;
}

const RANGES: {name: string; start: number; end: number}[] = [
  {name: 'Basic Latin', start: 0x20, end: 0x7e},
  {name: 'Latin-1 Supplement', start: 0xa0, end: 0xff},
  {name: 'Latin Extended A', start: 0x100, end: 0x17f},
  {name: 'Latin Extended B', start: 0x180, end: 0x24f},
  {name: 'IPA Extensions', start: 0x250, end: 0x2af},
  {name: 'Spacing Modifier Letters', start: 0x2b0, end: 0x2ff},
  {name: 'Combining Diacritical Marks', start: 0x300, end: 0x36f},
  {name: 'Greek and Coptic', start: 0x370, end: 0x3ff},
  {name: 'Cyrillic', start: 0x400, end: 0x4ff},
  {name: 'Cyrillic Supplement', start: 0x500, end: 0x52f},
  {name: 'Armenian', start: 0x530, end: 0x58f},
  {name: 'Hebrew', start: 0x590, end: 0x5ff},
  {name: 'Arabic', start: 0x600, end: 0x6ff},
  {name: 'Devanagari', start: 0x900, end: 0x97f},
  {name: 'Thai', start: 0xe00, end: 0xe7f},
  {name: 'Georgian', start: 0x10a0, end: 0x10ff},
  {name: 'Hangul Jamo', start: 0x1100, end: 0x11ff},
  {name: 'Latin Extended Additional', start: 0x1e00, end: 0x1eff},
  {name: 'Greek Extended', start: 0x1f00, end: 0x1fff},
  {name: 'General Punctuation', start: 0x2000, end: 0x206f},
  {name: 'Superscripts and Subscripts', start: 0x2070, end: 0x209f},
  {name: 'Currency Symbols', start: 0x20a0, end: 0x20cf},
  {name: 'Combining Diacritical Marks for Symbols', start: 0x20d0, end: 0x20ff},
  {name: 'Letterlike Symbols', start: 0x2100, end: 0x214f},
  {name: 'Number Forms', start: 0x2150, end: 0x218f},
  {name: 'Arrows', start: 0x2190, end: 0x21ff},
  {name: 'Mathematical Operators', start: 0x2200, end: 0x22ff},
  {name: 'Miscellaneous Technical', start: 0x2300, end: 0x23ff},
  {name: 'Control Pictures', start: 0x2400, end: 0x243f},
  {name: 'Optical Character Recognition', start: 0x2440, end: 0x245f},
  {name: 'Enclosed Alphanumerics', start: 0x2460, end: 0x24ff},
  {name: 'Box Drawing', start: 0x2500, end: 0x257f},
  {name: 'Block Elements', start: 0x2580, end: 0x259f},
  {name: 'Geometric Shapes', start: 0x25a0, end: 0x25ff},
  {name: 'Miscellaneous Symbols', start: 0x2600, end: 0x26ff},
  {name: 'Dingbats', start: 0x2700, end: 0x27bf},
  {name: 'Miscellaneous Mathematical Symbols A', start: 0x27c0, end: 0x27ef},
  {name: 'Supplemental Arrows A', start: 0x27f0, end: 0x27ff},
  {name: 'Braille Patterns', start: 0x2800, end: 0x28ff},
  {name: 'Supplemental Arrows B', start: 0x2900, end: 0x297f},
  {name: 'Miscellaneous Mathematical Symbols B', start: 0x2980, end: 0x29ff},
  {name: 'Supplemental Mathematical Operators', start: 0x2a00, end: 0x2aff},
  {name: 'Miscellaneous Symbols and Arrows', start: 0x2b00, end: 0x2bff},
  {name: 'Latin Extended C', start: 0x2c60, end: 0x2c7f},
  {name: 'Cyrillic Extended A', start: 0x2de0, end: 0x2dff},
  {name: 'Supplemental Punctuation', start: 0x2e00, end: 0x2e7f},
  {name: 'CJK Symbols and Punctuation', start: 0x3000, end: 0x303f},
  {name: 'Hiragana', start: 0x3040, end: 0x309f},
  {name: 'Katakana', start: 0x30a0, end: 0x30ff},
  {name: 'Latin Extended D', start: 0xa720, end: 0xa7ff},
  {name: 'Private Use Area', start: 0xe000, end: 0xf8ff},
  {name: 'Alphabetic Presentation Forms', start: 0xfb00, end: 0xfb4f},
  {name: 'Halfwidth and Fullwidth Forms', start: 0xff00, end: 0xffef},
  {name: 'Specials', start: 0xfff0, end: 0xffff},
];

const RECENT_KEY = 'docs.recent-symbols';
const RECENT_MAX = 22;

interface Recent {
  code: number;
  font: string;
}

const isRecent = (item: unknown): item is Recent =>
  !!item && typeof (item as Recent).font === 'string' && Number.isInteger((item as Recent).code) && (item as Recent).code >= 0 && (item as Recent).code <= 0x10ffff;

const readRecent = (): Recent[] => {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
    return Array.isArray(stored) ? stored.filter(isRecent) : [];
  } catch {
    return [];
  }
};

const pushRecent = (entry: Recent) => {
  try {
    const list = [entry, ...readRecent().filter(item => item.code !== entry.code || item.font !== entry.font)].slice(0, RECENT_MAX);
    localStorage.setItem(RECENT_KEY, JSON.stringify(list));
  } catch {}
};

const SPECIAL: {code: string; label: ReturnType<typeof message>; symbol: string; shortcut: string; special?: Record<string, boolean>}[] = [
  {code: '2014', label: message('Em dash'), symbol: '—', shortcut: 'Alt + Ctrl + Num -'},
  {code: '2013', label: message('En dash'), symbol: '–', shortcut: 'Ctrl + Num -'},
  {code: '002D', label: message('Non-breaking hyphen'), symbol: '‑', shortcut: 'Ctrl + Shift + _', special: {NonBreakingHyphen: true}},
  {code: '2003', label: message('Em space'), symbol: '', shortcut: ''},
  {code: '2002', label: message('En space'), symbol: '', shortcut: ''},
  {code: '2005', label: message('1/4 em space'), symbol: '', shortcut: ''},
  {code: '00A0', label: message('Non-breaking space'), symbol: '°', shortcut: 'Ctrl + Shift + Space'},
  {code: '00A9', label: message('Copyright sign'), symbol: '©', shortcut: 'Alt + Ctrl + G'},
  {code: '00AE', label: message('Registered sign'), symbol: '®', shortcut: 'Alt + Ctrl + R'},
  {code: '2122', label: message('Trademark sign'), symbol: '™', shortcut: 'Alt + Ctrl + T'},
  {code: '00A7', label: message('Section sign'), symbol: '§', shortcut: ''},
  {code: '00B6', label: message('Pilcrow sign'), symbol: '¶', shortcut: ''},
  {code: '2026', label: message('Horizontal ellipsis'), symbol: '…', shortcut: 'Alt + Ctrl + .'},
  {code: '2018', label: message('Single opening quote'), symbol: '‘', shortcut: ''},
  {code: '2019', label: message('Single closing quote'), symbol: '’', shortcut: ''},
  {code: '201C', label: message('Double opening quote'), symbol: '“', shortcut: ''},
  {code: '201D', label: message('Double closing quote'), symbol: '”', shortcut: ''},
];

const COLUMNS = 18;
const CELL = 32;

function Grid({range, font, code, onPick, onCommit}: {range: {start: number; end: number}; font: string; code: number; onPick: (code: number) => void; onCommit: (code: number) => void}) {
  const scroller = useRef<HTMLDivElement>(null);
  const total = range.end - range.start + 1;
  const rows = Math.ceil(total / COLUMNS);
  const virtual = useVirtualizer({count: rows, getScrollElement: () => scroller.current, estimateSize: () => CELL, overscan: 4});
  return (
    <div ref={scroller} className="docs-scrollbar h-[256px] overflow-y-auto rounded-lg border border-divider">
      <div className="relative" style={{height: virtual.getTotalSize()}}>
        {virtual.getVirtualItems().map(item => (
          <div key={item.key} className="absolute left-0 right-0 flex justify-center" style={{top: item.start, height: CELL}}>
            {Array.from({length: COLUMNS}, (_, column) => {
              const value = range.start + item.index * COLUMNS + column;
              if (value > range.end) return <span key={column} style={{width: CELL}} />;
              return (
                <button
                  key={column}
                  type="button"
                  aria-pressed={value === code}
                  aria-label={value.toString(16).toUpperCase()}
                  data-symbol={value}
                  className={clsx('flex flex-shrink-0 items-center justify-center rounded-lg text-[17px]', value === code ? 'bg-selected' : 'hover:bg-hover')}
                  style={{width: CELL, height: CELL, fontFamily: `'${font}', sans-serif`}}
                  onClick={() => onPick(value)}
                  onDoubleClick={() => onCommit(value)}
                >
                  {String.fromCodePoint(value)}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

export function SymbolDialog({initialFont, initialCode}: {initialFont?: string; initialCode?: number}) {
  const {close} = useDialogContext();
  const engine = useEngine();
  const [fonts, setFonts] = useState<FontEntry[]>([]);
  const [tab, setTab] = useState<'symbols' | 'special'>('symbols');
  const [font, setFont] = useState(initialFont ?? 'Arial');
  const [code, setCode] = useState(initialCode ?? 0x21);
  const [hexDraft, setHexDraft] = useState((initialCode ?? 0x21).toString(16).toUpperCase().padStart(4, '0'));
  const [specialIndex, setSpecialIndex] = useState(0);
  const [recent, setRecent] = useState(readRecent);

  useEffect(() => {
    void engine.client.host<FontEntry[]>('mediaFontList').then(setFonts);
    if (!initialFont) void engine.client.host<string | null>('mediaCaretFont').then(name => name && setFont(name));
  }, [engine, initialFont]);

  const range = useMemo(() => RANGES.find(item => code >= item.start && code <= item.end) ?? RANGES[0], [code]);

  const insert = (symbolFont: string | undefined, value: number, special?: Record<string, boolean>) => {
    void engine.client.call('asc_insertSymbol', symbolFont ?? font, value, special);
  };

  const commitSymbol = (value: number, symbolFont = font) => {
    insert(symbolFont, value);
    pushRecent({code: value, font: symbolFont});
    setRecent(readRecent());
  };

  const commitSpecial = (index: number) => {
    const entry = SPECIAL[index];
    insert(undefined, parseInt(entry.code, 16), entry.special);
  };

  const choose = (value: number) => {
    setCode(value);
    setHexDraft(value.toString(16).toUpperCase().padStart(4, '0'));
  };

  return (
    <Dialog size="w-[680px]">
      <DialogHeader>
        <Trans message="Symbol" />
      </DialogHeader>
      <DialogBody>
        <div className="mb-14">
          <PillTabs
            size="sm"
            value={tab}
            onChange={value => setTab(value as 'symbols' | 'special')}
            items={[
              {key: 'symbols', label: <Trans message="Symbols" />},
              {key: 'special', label: <Trans message="Special characters" />},
            ]}
          />
        </div>
        <div className="grid">
          <TabPane active={tab === 'symbols'}>
            <div className="flex flex-col gap-12">
              <div className="grid grid-cols-2 gap-10">
                <Select showSearchField label={<Trans message="Font" />} selectedValue={font} onSelectionChange={(value: PrimitiveValue) => setFont(String(value))}>
                  {fonts.map(entry => (
                    <Option key={entry.name} value={entry.name}>
                      {entry.name}
                    </Option>
                  ))}
                </Select>
                <Select label={<Trans message="Range" />} selectedValue={range.name} onSelectionChange={(value: PrimitiveValue) => {
                  const next = RANGES.find(item => item.name === value);
                  if (next) choose(next.start);
                }}>
                  {RANGES.map(item => (
                    <Option key={item.name} value={item.name}>
                      {item.name}
                    </Option>
                  ))}
                </Select>
              </div>
              <Grid range={range} font={font} code={code} onPick={choose} onCommit={commitSymbol} />
              <div>
                <div className="mb-6 text-xs font-semibold text-muted">
                  <Trans message="Recently used symbols" />
                </div>
                <div className="flex h-34 flex-wrap gap-2 overflow-hidden">
                  {recent.map(item => (
                    <button
                      key={`${item.font}-${item.code}`}
                      type="button"
                      aria-label={item.code.toString(16).toUpperCase()}
                      className="flex h-32 w-32 items-center justify-center rounded-lg text-[17px] hover:bg-hover"
                      style={{fontFamily: `'${item.font}', sans-serif`}}
                      onClick={() => {
                        setFont(item.font);
                        choose(item.code);
                      }}
                      onDoubleClick={() => commitSymbol(item.code, item.font)}
                    >
                      {String.fromCodePoint(item.code)}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-end gap-12">
                <TextField
                  className="w-[160px]"
                  label={<Trans message="Unicode HEX value" />}
                  value={hexDraft}
                  onChange={event => {
                    const value = event.target.value.toUpperCase();
                    setHexDraft(value);
                    const parsed = parseInt(value, 16);
                    if (/^[0-9A-F]{1,5}$/.test(value) && parsed >= 0x20 && parsed <= 0xffff) setCode(parsed);
                  }}
                />
                <span className="min-w-0 truncate pb-8 text-sm text-muted">{font}</span>
              </div>
            </div>
          </TabPane>
          <TabPane active={tab === 'special'}>
            <div className="docs-scrollbar h-[400px] overflow-y-auto">
              <div className="flex h-34 items-center gap-8 text-xs font-semibold text-muted">
                <span className="w-[70px] text-center">
                  <Trans message="Character" />
                </span>
                <span className="flex-auto" />
                <span className="w-[180px]">
                  <Trans message="Shortcut key" />
                </span>
              </div>
              {SPECIAL.map((entry, index) => (
                <button
                  key={entry.code}
                  type="button"
                  aria-pressed={index === specialIndex}
                  className={clsx('flex h-36 w-full items-center gap-8 rounded-[10px] text-left text-sm', index === specialIndex ? 'bg-selected' : 'hover:bg-hover')}
                  onClick={() => setSpecialIndex(index)}
                  onDoubleClick={() => commitSpecial(index)}
                >
                  <span className="w-[70px] text-center">{entry.symbol}</span>
                  <span className="min-w-0 flex-auto truncate">
                    <Trans {...entry.label} />
                  </span>
                  <span className="w-[180px] text-muted">{entry.shortcut}</span>
                </button>
              ))}
            </div>
          </TabPane>
        </div>
      </DialogBody>
      <DialogFooter>
        <Button onClick={() => close()}>
          <Trans message="Close" />
        </Button>
        <Button
          variant="flat"
          color="primary"
          onClick={() => {
            if (tab === 'symbols') commitSymbol(code);
            else commitSpecial(specialIndex);
          }}
        >
          <Trans message="Insert" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
