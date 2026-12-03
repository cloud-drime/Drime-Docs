import {message, type MessageDescriptor} from '../../../i18n';

export interface EmojiEntry {
  id: string;
  name: string;
  keywords: string[];
  skins: {native: string}[];
  version: number;
}

export interface EmojiSection {
  id: string;
  label: MessageDescriptor;
  emojis: EmojiEntry[];
}

interface EmojiData {
  categories: {id: string; emojis: string[]}[];
  emojis: Record<string, EmojiEntry>;
}

export interface EmojiSet {
  sections: EmojiSection[];
  byId: Map<string, EmojiEntry>;
}

const MAX_VERSION = 14;
const RECENT_KEY = 'docs.recent-emoji';
const TONE_KEY = 'docs.emoji-tone';
const RECENT_MAX = 27;

export const CATEGORY_LABELS: Record<string, MessageDescriptor> = {
  recent: message('Recently used'),
  people: message('Smileys & people'),
  nature: message('Animals & nature'),
  foods: message('Food & drink'),
  activity: message('Activities'),
  places: message('Travel & places'),
  objects: message('Objects'),
  symbols: message('Symbols'),
  flags: message('Flags'),
};

let loading: Promise<EmojiSet> | null = null;

export function loadEmojiSet(): Promise<EmojiSet> {
  loading ??= import('@emoji-mart/data').then(module => {
    const data = ((module as {default?: unknown}).default ?? module) as EmojiData;
    const byId = new Map<string, EmojiEntry>();
    const sections = data.categories.map(category => ({
      id: category.id,
      label: CATEGORY_LABELS[category.id] ?? message('Symbols'),
      emojis: category.emojis.flatMap(id => {
        const entry = data.emojis[id];
        if (!entry || entry.version > MAX_VERSION) return [];
        byId.set(id, entry);
        return [entry];
      }),
    }));
    return {sections, byId};
  });
  return loading;
}

export function searchEmoji(set: EmojiSet, query: string, limit = 180): EmojiEntry[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  const scored: {entry: EmojiEntry; score: number}[] = [];
  set.byId.forEach(entry => {
    const name = entry.name.toLowerCase();
    const words = [entry.id, name, ...entry.keywords];
    let score = 0;
    for (const term of terms) {
      if (name === term || entry.id === term) score += 3;
      else if (words.some(word => word.startsWith(term))) score += 2;
      else if (words.some(word => word.includes(term))) score += 1;
      else return;
    }
    scored.push({entry, score});
  });
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(item => item.entry);
}

export const nativeOf = (entry: EmojiEntry, tone: number) => (entry.skins[tone] ?? entry.skins[0]).native;

function read<T>(key: string, fallback: T, valid: (value: unknown) => value is T): T {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
    return valid(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

const isIdList = (value: unknown): value is string[] => Array.isArray(value) && value.every(item => typeof item === 'string');
const isTone = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 5;

export const readRecentEmoji = () => read(RECENT_KEY, [], isIdList);
export const rememberEmoji = (id: string) => write(RECENT_KEY, [id, ...readRecentEmoji().filter(item => item !== id)].slice(0, RECENT_MAX));
export const readTone = () => read(TONE_KEY, 0, isTone);
export const writeTone = (tone: number) => write(TONE_KEY, tone);
