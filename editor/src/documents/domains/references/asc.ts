export const SdtLock = {ContentLocked: 0, SdtContentLocked: 1, SdtLocked: 2, Unlocked: 3} as const;
export const SdtType = {None: 0, CheckBox: 1, Picture: 2, ComboBox: 3, DropDownList: 4, DateTime: 5, TOC: 10, Complex: 11, Signature: 12} as const;
export const SdtAppearance = {Frame: 1, Hidden: 2} as const;
export const TabLeader = {Dot: 0, Heavy: 1, Hyphen: 2, MiddleDot: 3, None: 4, Underscore: 5} as const;
export const TocStyle = {Current: 0, Simple: 1, Standard: 2, Modern: 3, Classic: 4, Web: 5} as const;
export const TofStyle = {Current: 0, Classic: 1, Distinctive: 2, Centered: 3, Formal: 4, Simple: 5, Web: 6} as const;
export const FootnotePos = {BeneathText: 0, PageBottom: 2} as const;
export const EndnotePos = {DocEnd: 0, SectEnd: 1} as const;
export const FootnoteRestart = {Continuous: 0, EachSect: 1, EachPage: 2} as const;
export const RefTo = {
  Text: 0,
  PageNum: 1,
  ParaNum: 2,
  ParaNumNoContext: 3,
  ParaNumFullContext: 4,
  AboveBelow: 5,
  OnlyLabelAndNumber: 6,
  OnlyCaptionText: 7,
  NoteNumber: 8,
  NoteNumberFormatted: 9,
} as const;
export const UrlType = {Invalid: 0, Http: 1, Email: 2, Unsafe: 3} as const;
export const CombWidthRule = {AtLeast: 0, Auto: 1, Exact: 2} as const;
export const PictureScale = {Always: 0, Bigger: 1, Smaller: 2, Never: 3} as const;
export const TextFormat = {None: 0, Digit: 1, Letter: 2, Mask: 3, RegExp: 4} as const;
export const ObjectType = {Paragraph: 0, Table: 1, Image: 2, Header: 3, Hyperlink: 4, Math: 10} as const;
export const US_ENGLISH = 0x0409;
export const TWIPS_PER_CM = (72 * 20) / 2.54;

type Rgb = [number, number, number];

export const toHex = (rgb: Rgb | null | undefined) =>
  rgb ? `#${rgb.map(part => Math.max(0, Math.min(255, part)).toString(16).padStart(2, '0')).join('')}` : null;

export function toRgb(hex: string): Rgb {
  const value = hex.replace('#', '');
  const full = value.length === 3 ? value.replace(/./g, ch => ch + ch) : value;
  return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
}

export interface PlainListItem {
  name: string;
  value: string;
}

export interface PlainControl {
  id: string;
  alias: string;
  tag: string;
  placeholder: string;
  appearance: number;
  color: Rgb | null;
  lock: number;
  temporary: boolean;
  specificType: number;
  levelType: number;
  complex: boolean;
  signature: boolean;
  newKey: string;
  list: PlainListItem[] | null;
  date: {format: string; lang: number; fullDate: number | null; text: string} | null;
  dateFormats?: string[];
  checkbox: {
    checked: boolean;
    checkedSymbol: number;
    checkedFont: string;
    uncheckedSymbol: number;
    uncheckedFont: string;
    groupKey?: string;
    choiceName?: string;
    label?: string;
  } | null;
  form: {
    key: string;
    label: string;
    helpText: string;
    required: boolean;
    fixed: boolean;
    role: string;
    spellCheck: boolean;
    border: Rgb | null;
    shd: Rgb | null;
  } | null;
  text: {
    maxChars: number | boolean;
    comb: boolean;
    width: number;
    widthRule?: number;
    placeholderSymbol: number;
    placeholderFont: string;
    multiLine: boolean;
    autoFit: boolean;
    formatType: number;
    mask: string;
    regExp: string;
    symbols: string;
    autoWidth?: number;
  } | null;
  picture: {
    scaleFlag: number;
    aspect: boolean;
    respectBorders: boolean;
    shiftX: number;
    shiftY: number;
  } | null;
  formKeys?: string[];
  groupKeys?: string[];
  connected?: number;
  value?: unknown;
}

export interface RefsState {
  paragraphLocked: boolean;
  headerLocked: boolean;
  imageLocked: boolean;
  inHeader: boolean;
  inEquation: boolean;
  inImage: boolean;
  inImageInline: boolean;
  inTable: boolean;
  inPara: boolean;
  objectType: number | null;
  hyperlink: {value: string; bookmark: string; tooltip: string; text: string | null} | null;
  canAddHyperlink: boolean;
  richDelLock: boolean;
  richEditLock: boolean;
  plainDelLock: boolean;
  plainEditLock: boolean;
  inControl: boolean;
  control: PlainControl | null;
  controlPlain: boolean;
  lockType: number;
  contentLocked: boolean;
  isForm: boolean;
  simpleInsideComplex: boolean;
  cantUpdateTOF: boolean;
  inFootnote: boolean;
  inEndnote: boolean;
  tocPr: boolean;
  protection: {readOnly: boolean; forms: boolean; comments: boolean; review: boolean} | null;
}

export type TocPreset = 'numbers' | 'dots' | 'links';

export interface TocEntry {
  text: string;
  left: number;
  top: number;
  bottom: number;
  linked: boolean;
  level: number;
  exists: boolean;
}

export interface TocCaret {
  preset: TocPreset | null;
  rect: {left: number; top: number; right: number; bottom: number} | null;
  empty: boolean;
  outside: number;
  entry: TocEntry | null;
}

export const TOC_CARET_EVENT = 'docs:refs:toc';

export interface FormRole {
  name: string;
  color: Rgb | null;
  fields: number;
}
