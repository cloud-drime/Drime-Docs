import {ReactNode} from 'react';

interface PresetLevel {
  numFmt?: {val?: string};
  lvlText?: string;
  rPr?: {rFonts?: {ascii?: string; hAnsi?: string}};
}

interface Preset {
  Type?: string;
  Lvl?: PresetLevel[];
}

function parsePreset(info: string): Preset | null {
  try {
    const value = JSON.parse(info) as Preset;
    return value && typeof value === 'object' ? value : null;
  } catch {
    return null;
  }
}

const DEFAULT_BULLET_LEVELS: PresetLevel[] = [
  {numFmt: {val: 'bullet'}, lvlText: '·', rPr: {rFonts: {ascii: 'Symbol'}}},
  {numFmt: {val: 'bullet'}, lvlText: 'o', rPr: {rFonts: {ascii: 'Courier New'}}},
  {numFmt: {val: 'bullet'}, lvlText: '§', rPr: {rFonts: {ascii: 'Wingdings'}}},
];
const DEFAULT_NUMBER_LEVELS: PresetLevel[] = [
  {numFmt: {val: 'decimal'}, lvlText: '%1.'},
  {numFmt: {val: 'lowerLetter'}, lvlText: '%2.'},
  {numFmt: {val: 'lowerRoman'}, lvlText: '%3.'},
];

const ROW_LEVELS = [0, 1, 1, 2, 0];

export function isDrawable(info: string): boolean {
  const preset = parsePreset(info);
  if (!preset) return false;
  if (preset.Type === 'remove') return true;
  return !!preset.Lvl?.length && preset.Lvl.every(level => !!level.numFmt?.val || level.lvlText !== undefined);
}

function levelsOf(preset: Preset, multilevel: boolean): PresetLevel[] {
  const own = preset.Lvl ?? [];
  if (multilevel && own.length >= 3) return own.slice(0, 3);
  const defaults = preset.Type === 'bullet' ? DEFAULT_BULLET_LEVELS : DEFAULT_NUMBER_LEVELS;
  return [own[0] ?? defaults[0], defaults[1], defaults[2]];
}

function toRoman(value: number): string {
  const table: [number, string][] = [
    [1000, 'm'],
    [900, 'cm'],
    [500, 'd'],
    [400, 'cd'],
    [100, 'c'],
    [90, 'xc'],
    [50, 'l'],
    [40, 'xl'],
    [10, 'x'],
    [9, 'ix'],
    [5, 'v'],
    [4, 'iv'],
    [1, 'i'],
  ];
  let rest = value;
  let out = '';
  table.forEach(([size, text]) => {
    while (rest >= size) {
      out += text;
      rest -= size;
    }
  });
  return out;
}

function formatNumber(value: number, format: string | undefined): string {
  switch (format) {
    case 'lowerLetter':
      return String.fromCharCode(96 + ((value - 1) % 26) + 1);
    case 'upperLetter':
      return String.fromCharCode(64 + ((value - 1) % 26) + 1);
    case 'lowerRoman':
      return toRoman(value);
    case 'upperRoman':
      return toRoman(value).toUpperCase();
    case 'decimalZero':
      return value < 10 ? `0${value}` : String(value);
    case 'none':
      return '';
    default:
      return String(value);
  }
}

function numberLabel(levels: PresetLevel[], level: number, counters: number[]): string {
  const text = levels[level].lvlText ?? '';
  return text.replace(/%([1-9])/g, (_, digit: string) => {
    const index = Number(digit) - 1;
    return formatNumber(counters[index] || 1, levels[index]?.numFmt?.val ?? 'decimal');
  });
}

type Marker = 'dot' | 'circle' | 'square' | 'diamonds' | 'arrow' | 'check' | 'diamond' | 'dash';

function markerOf(level: PresetLevel): Marker | null {
  const font = (level.rPr?.rFonts?.ascii ?? level.rPr?.rFonts?.hAnsi ?? '').toLowerCase();
  const text = level.lvlText ?? '';
  if (font === 'symbol') {
    if (text === '·' || text === '\uF0B7') return 'dot';
    if (text === '¨' || text === '\uF0A8') return 'diamond';
  }
  if (font === 'wingdings') {
    if (text === '§' || text === '\uF0A7') return 'square';
    if (text === 'v' || text === '\uF076') return 'diamonds';
    if (text === 'Ø' || text === '\uF0D8') return 'arrow';
    if (text === 'ü' || text === '\uF0FC') return 'check';
    if (text === 'n' || text === '\uF06E') return 'square';
    if (text === 'l' || text === '\uF06C') return 'dot';
  }
  if (font === 'courier new' && text === 'o') return 'circle';
  if (text === '•' || text === '●') return 'dot';
  if (text === '○' || text === 'o') return 'circle';
  if (text === '▪' || text === '■') return 'square';
  if (text === '–' || text === '-' || text === '—') return 'dash';
  if (text === '✓' || text === '✔') return 'check';
  if (text === '◆' || text === '♦') return 'diamond';
  if (text === '➢' || text === '►' || text === '▶') return 'arrow';
  return null;
}

function MarkerGlyph({marker, x, y}: {marker: Marker; x: number; y: number}) {
  switch (marker) {
    case 'dot':
      return <circle cx={x + 1.8} cy={y} r={1.6} fill="currentColor" />;
    case 'circle':
      return <circle cx={x + 1.8} cy={y} r={1.5} fill="none" stroke="currentColor" strokeWidth={0.8} />;
    case 'square':
      return <rect x={x + 0.3} y={y - 1.5} width={3} height={3} rx={0.3} fill="currentColor" />;
    case 'diamond':
      return <path d={`M${x + 1.8} ${y - 2}L${x + 3.8} ${y}L${x + 1.8} ${y + 2}L${x - 0.2} ${y}Z`} fill="currentColor" />;
    case 'diamonds':
      return (
        <g fill="currentColor">
          {[
            [0, -1.6],
            [1.6, 0],
            [0, 1.6],
            [-1.6, 0],
          ].map(([dx, dy]) => (
            <path key={`${dx}${dy}`} d={`M${x + 1.8 + dx} ${y + dy - 0.8}L${x + 2.6 + dx} ${y + dy}L${x + 1.8 + dx} ${y + dy + 0.8}L${x + 1 + dx} ${y + dy}Z`} />
          ))}
        </g>
      );
    case 'arrow':
      return <path d={`M${x} ${y - 2}L${x + 4} ${y}L${x} ${y + 2}L${x + 1} ${y}Z`} fill="currentColor" />;
    case 'check':
      return <path d={`M${x} ${y}L${x + 1.4} ${y + 1.6}L${x + 4} ${y - 1.8}`} fill="none" stroke="currentColor" strokeWidth={0.9} strokeLinecap="round" strokeLinejoin="round" />;
    case 'dash':
      return <rect x={x} y={y - 0.45} width={3.6} height={0.9} rx={0.45} fill="currentColor" />;
  }
}

function labelWidth(text: string, size: number): number {
  let width = 0;
  for (const char of text) {
    if ('.,)(:'.includes(char)) width += 0.32;
    else if (char === ' ') width += 0.3;
    else if (/[A-Z0-9]/.test(char)) width += 0.62;
    else if (/[ijl]/.test(char)) width += 0.28;
    else width += 0.52;
  }
  return width * size;
}

const WIDTH = 72;
const HEIGHT = 52;
const ROW_GAP = 9;
const FIRST_ROW = 8;
const INDENT = 8;
const LEFT = 6;
const RIGHT = 6;
const LABEL_SIZE = 6.5;

function Bar({from, y}: {from: number; y: number}) {
  const start = Math.min(from, WIDTH - RIGHT - 12);
  return <rect x={start} y={y - 1.5} width={WIDTH - RIGHT - start} height={3} rx={1.5} fill="currentColor" opacity={0.2} />;
}

export function ListPresetPreview({info, multilevel}: {info: string; multilevel: boolean}) {
  const preset = parsePreset(info);
  const lines: ReactNode[] = [];
  if (preset && preset.Type !== 'remove') {
    const levels = levelsOf(preset, multilevel);
    const counters = [0, 0, 0];
    ROW_LEVELS.forEach((level, row) => {
      counters[level] += 1;
      for (let deeper = level + 1; deeper < counters.length; deeper++) counters[deeper] = 0;
      const y = FIRST_ROW + row * ROW_GAP;
      const x = LEFT + level * INDENT;
      const definition = levels[level];
      if (definition.numFmt?.val === 'bullet') {
        const marker = markerOf(definition);
        if (marker) {
          lines.push(
            <g key={row}>
              <MarkerGlyph marker={marker} x={x} y={y} />
              <Bar from={x + 7} y={y} />
            </g>,
          );
        } else {
          lines.push(
            <g key={row}>
              <text x={x} y={y + 2.2} fontSize={LABEL_SIZE} fill="currentColor">
                {(definition.lvlText ?? '').slice(0, 2)}
              </text>
              <Bar from={x + 7} y={y} />
            </g>,
          );
        }
        return;
      }
      const label = numberLabel(levels, level, counters);
      const size = label.length > 6 ? LABEL_SIZE - 1 : LABEL_SIZE;
      lines.push(
        <g key={row}>
          {label && (
            <text x={x} y={y + 2.2} fontSize={size} fill="currentColor" style={{fontVariantNumeric: 'tabular-nums'}}>
              {label}
            </text>
          )}
          <Bar from={x + (label ? labelWidth(label, size) + 3 : 0)} y={y} />
        </g>,
      );
    });
  }
  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} width={WIDTH} height={HEIGHT} aria-hidden="true" focusable="false" className="pointer-events-none">
      {lines}
    </svg>
  );
}
