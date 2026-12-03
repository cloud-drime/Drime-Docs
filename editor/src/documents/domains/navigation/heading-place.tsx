import {type EngineHandle, useEngine} from '../../../engine/engine-context';
import {copyPendingLink, type Place, usePlaceTarget} from '../../../shell/place-url';

interface HeadingItem {
  index: number;
  text: string;
  isNotHeader: boolean;
}

interface HeadingEntry {
  index: number;
  text: string;
  anchor: string | null;
}

interface BookmarkItem {
  name: string;
}

const STORED_ANCHOR = /^h\.([0-9a-f]{8})$/;

function headingSlug(text: string): string {
  const slug = text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'heading';
}

function headingAnchors(items: HeadingItem[]): Map<number, string> {
  const taken = new Set<string>();
  const anchors = new Map<number, string>();
  for (const item of items) {
    if (item.isNotHeader) continue;
    const base = headingSlug(item.text);
    let slug = base;
    for (let count = 2; taken.has(slug); count++) slug = `${base}-${count}`;
    taken.add(slug);
    anchors.set(item.index, `h.${slug}`);
  }
  return anchors;
}

function matchHeadings(outline: HeadingItem[], headings: HeadingEntry[]): Map<number, HeadingEntry> {
  const matched = new Map<number, HeadingEntry>();
  let next = 0;
  for (const item of outline) {
    if (item.isNotHeader || !item.text) continue;
    const at = headings.findIndex((heading, position) => position >= next && heading.text === item.text);
    if (at < 0) continue;
    matched.set(item.index, headings[at]);
    next = at + 1;
  }
  return matched;
}

async function storedAnchor(engine: EngineHandle, outline: HeadingItem[], index: number): Promise<string | null> {
  const headings = await engine.client.host<HeadingEntry[]>('headingIds');
  const entry = matchHeadings(outline, headings).get(index);
  if (!entry || entry.anchor) return entry?.anchor ?? null;
  const tagged = await engine.client.host<HeadingEntry[]>('headingTag', [{index: entry.index}]);
  return matchHeadings(outline, tagged).get(index)?.anchor ?? null;
}

async function headingAnchor(engine: EngineHandle, index: number): Promise<string | undefined> {
  const outline = await engine.client.host<HeadingItem[]>('outlineHeadings');
  const stored = await storedAnchor(engine, outline, index).catch(() => null);
  return stored ? `h.${stored}` : headingAnchors(outline).get(index);
}

export function copyHeadingLink(engine: EngineHandle, index: number) {
  void copyPendingLink(headingAnchor(engine, index).then((anchor): [Place, Place] => [{}, anchor ? {heading: anchor} : {}]));
}

async function goToPlace(engine: EngineHandle, place: Place) {
  const heading = place.heading?.startsWith('h.') ? place.heading : null;
  const bookmark = place.bookmark?.startsWith('id.') ? place.bookmark.slice(3) : null;
  if (heading) {
    const stored = STORED_ANCHOR.exec(heading);
    if (stored && (await engine.client.host<boolean>('headingReveal', stored[1]))) return;
    const items = await engine.client.host<HeadingItem[]>('outlineHeadings');
    const index = [...headingAnchors(items)].find(([, anchor]) => anchor === heading)?.[0];
    const item = items.find(entry => entry.index === index);
    if (item) await engine.client.host('outlineReveal', item.index, item.text);
  } else if (bookmark?.startsWith('_Tab_')) {
    await engine.client.host('docTabsReveal', bookmark);
  } else if (bookmark) {
    const list = await engine.client.host<BookmarkItem[]>('refsBookmarks', true);
    if (list.some(item => item.name === bookmark)) await engine.client.host('refsBookmarkGoto', bookmark);
  }
}

export function HeadingPlace() {
  const engine = useEngine();
  usePlaceTarget(place => goToPlace(engine, place));
  return null;
}
