import {useCallback, useEffect, useMemo, useRef, useSyncExternalStore} from 'react';
import {type DocsHost, type DocsId, type DocsUser, useDocsHost} from '../host';
import {useEngine, useEngineOpened, useEngineValue} from '../engine/engine-context';
import type {EngineStore} from '../engine/engine-store';
import {useEditorMode} from '../commands/command-context';

export type DocsReviewMode = 'edit' | 'review' | 'view';

interface ReviewCapabilities {
  isEdit: boolean;
  canReview: boolean;
  canComment: boolean;
  canDeleteComments: boolean;
  canChat: boolean;
}

interface ReviewProtection {
  type: number;
  isReadOnly: boolean;
  isCommentsOnly: boolean;
  isReviewOnly: boolean;
  isFormsOnly: boolean;
}

export interface ReviewState {
  ready: boolean;
  me: {id: string; name: string; image: string};
  mode: DocsReviewMode;
  capabilities: ReviewCapabilities;
  track: boolean;
  trackGlobal: boolean;
  trackForEveryone: boolean;
  displayMode: number;
  protection: ReviewProtection;
  following: string | null;
  disconnected: boolean;
  rightsLost: boolean;
  canAcceptReject: boolean;
  canUseComments: boolean;
}

export const DISPLAY_MODE = {markup: 0, final: 1, original: 2, simple: 3} as const;

const PROTECT_TYPE = {comments: 0, forms: 1, none: 2, readOnly: 3, trackedChanges: 4} as const;

const NO_CAPABILITIES: ReviewCapabilities = {
  isEdit: false,
  canReview: false,
  canComment: false,
  canDeleteComments: false,
  canChat: false,
};

const INITIAL_STATE: ReviewState = {
  ready: false,
  me: {id: '', name: '', image: ''},
  mode: 'view',
  capabilities: NO_CAPABILITIES,
  track: false,
  trackGlobal: false,
  trackForEveryone: false,
  displayMode: DISPLAY_MODE.markup,
  protection: {type: PROTECT_TYPE.none, isReadOnly: false, isCommentsOnly: false, isReviewOnly: false, isFormsOnly: false},
  following: null,
  disconnected: false,
  rightsLost: false,
  canAcceptReject: false,
  canUseComments: false,
};

export function useReviewState(): ReviewState {
  return useEngineValue('docs:review:state', args => args[0] as ReviewState, INITIAL_STATE);
}

export function useCanComment(): boolean {
  const {canUseComments, capabilities} = useReviewState();
  const mode = useEditorMode();
  // Comment-only access opens the engine in view mode.
  const commentOnly = capabilities?.isEdit === false && capabilities?.canComment === true;
  return canUseComments && (mode !== 'view' || commentOnly);
}

export interface DocReply {
  index: number;
  userId: string;
  userName: string;
  time: number | null;
  text: string;
  editable: boolean;
  removable: boolean;
}

export interface DocComment {
  id: string;
  guid: string;
  userId: string;
  userName: string;
  time: number | null;
  quote: string | null;
  text: string;
  solved: boolean;
  unattached: boolean;
  replies: DocReply[];
  position: number;
  lockUserId: string | null;
  editable: boolean;
  removable: boolean;
  sheet?: number | null;
  sheetName?: string;
  cell?: string;
  value?: string;
  slide?: number | null;
  object?: CommentObject | null;
}

export interface CommentObject {
  kind: 'shape' | 'image' | 'chart' | 'table' | 'group' | 'other';
  text: string;
}

const NO_COMMENTS: DocComment[] = [];

export function useDocComments(): DocComment[] {
  return useEngineValue('docs:review:comments', args => args[0] as DocComment[], NO_COMMENTS);
}

export interface CommentFocus {
  ids: string[];
  x?: number;
  y?: number;
  leftX?: number;
  hint: boolean;
}

const NO_FOCUS: CommentFocus = {ids: [], hint: false};

export function useCommentFocus(): CommentFocus {
  return useEngineValue('docs:review:comment-focus', args => args[0] as CommentFocus, NO_FOCUS);
}

export interface ReviewUser {
  id: string;
  idOriginal: string;
  name: string;
  color: string;
  view: boolean;
}

const NO_USERS: {users: ReviewUser[]; own: string | null} = {users: [], own: null};

export function useReviewUsers() {
  return useEngineValue('docs:review:users', args => ({users: args[0] as ReviewUser[], own: args[1] as string | null}), NO_USERS);
}

export function useUserName(userId: string | null | undefined): string {
  const {users} = useReviewUsers();
  if (!userId) return '';
  const found = users.find(user => user.id === userId || user.idOriginal === userId);
  return found ? found.name : '';
}

export function useComposerRequest(): number | null {
  return useEngineValue('docs:review:composer', args => (args[0] ?? null) as number | null, null);
}

export function useCommentsPanelOpen(): boolean {
  return useEngineValue('docs:review:comments-panel', args => !!args[0], false);
}

const openComposers = new WeakMap<EngineStore, number>();

export function useComposerOpenFlag(active: boolean) {
  const {store} = useEngine();
  useEffect(() => {
    if (!active) return;
    const count = (openComposers.get(store) ?? 0) + 1;
    openComposers.set(store, count);
    if (count === 1) store.set('docs:composer-open', true);
    return () => {
      const left = Math.max(0, (openComposers.get(store) ?? 1) - 1);
      openComposers.set(store, left);
      if (left === 0) store.set('docs:composer-open', false);
    };
  }, [store, active]);
}

interface CursorLabel {
  id: string;
  x: number;
  y: number;
  color: string;
}

const NO_LABELS: CursorLabel[] = [];

export function useCursorLabels(): CursorLabel[] {
  return useEngineValue('docs:review:cursor-labels', args => (args[0] ?? NO_LABELS) as CursorLabel[], NO_LABELS);
}

export function useReviewHost() {
  const engine = useEngine();
  return useCallback(
    <T = unknown,>(command: string, ...args: unknown[]) => {
      const result = engine.client.host<T>(command, ...args);
      result.catch(error => console.error(error));
      return result;
    },
    [engine],
  );
}

export type DocPerson = DocsUser;

const NO_PEOPLE: DocPerson[] = [];
const PEOPLE_REFRESH_MS = 30_000;

const pictures = new Map<string, string>();

function pictureOf(url: string | null | undefined): string | undefined {
  return url || undefined;
}

interface PeopleEntry {
  people: DocPerson[];
  ok: boolean;
  at: number;
  loading: Promise<void> | null;
  listeners: Set<() => void>;
}

const directory = new Map<string, PeopleEntry>();

function peopleEntry(fileId: DocsId): PeopleEntry {
  const key = String(fileId);
  let entry = directory.get(key);
  if (!entry) directory.set(key, (entry = {people: NO_PEOPLE, ok: false, at: 0, loading: null, listeners: new Set()}));
  return entry;
}

function loadPeople(host: DocsHost, fileId: DocsId, entry: PeopleEntry) {
  entry.loading ??= host.users
    .mentionable(fileId)
    .then(
      people => {
        people.forEach(person => {
          const picture = pictureOf(person.avatarUrl);
          if (picture) pictures.set(String(person.id), picture);
        });
        entry.people = people;
        entry.ok = true;
      },
      () => {},
    )
    .finally(() => {
      entry.at = Date.now();
      entry.loading = null;
      entry.listeners.forEach(listener => listener());
    });
  return entry.loading;
}

function usePeopleQuery() {
  const engine = useEngine();
  const entry = peopleEntry(engine.fileId);
  const subscribe = useCallback(
    (listener: () => void) => {
      entry.listeners.add(listener);
      return () => void entry.listeners.delete(listener);
    },
    [entry],
  );
  const at = useSyncExternalStore(subscribe, () => entry.at);
  const opened = useEngineOpened();
  useEffect(() => {
    if (opened && !entry.at && !entry.loading) void loadPeople(engine.host, engine.fileId, entry);
  }, [engine, entry, opened]);
  const refetch = useCallback(() => loadPeople(engine.host, engine.fileId, entry), [engine, entry]);
  return {data: entry.people, isSuccess: entry.ok, dataUpdatedAt: at, refetch};
}

export function useDocPeople(): DocPerson[] {
  return usePeopleQuery().data ?? NO_PEOPLE;
}

export function personName(person: DocPerson): string {
  return person.name || person.email || '';
}

export function avatarIdentity(name: string, email?: string | null) {
  const [first = '', ...rest] = (name || '').trim().split(/\s+/);
  return {label: name, firstName: first || undefined, lastName: rest.join(' ') || undefined, email: email || undefined};
}

export function useSelf() {
  const {user} = useDocsHost();
  const {me} = useReviewState();
  const id = me.id || (user ? String(user.id) : '');
  const own = user && String(user.id) === id;
  return {
    id,
    name: me.name || user?.name || user?.email || '',
    email: user?.email ?? undefined,
    avatar: own ? pictureOf(user.avatarUrl) : pictureOf(me.image),
  };
}

export function useAvatarOf(): (userId: string | null | undefined) => string | undefined {
  const self = useSelf();
  const people = useDocPeople();
  return useCallback(
    (userId: string | null | undefined) => {
      if (!userId) return undefined;
      if (userId === self.id) return self.avatar;
      return pictureOf(people.find(person => String(person.id) === userId)?.avatarUrl) ?? pictures.get(userId);
    },
    [self.id, self.avatar, people],
  );
}

export function usePeopleRefresh() {
  const query = usePeopleQuery();
  const {me} = useReviewState();
  const {users} = useReviewUsers();
  const comments = useDocComments();
  const asked = useRef(new Set<string>());

  const unknown = useMemo(() => {
    if (!query.isSuccess) return '';
    const known = new Set(query.data.map(person => String(person.id)));
    const ids = new Set<string>();
    users.forEach(user => ids.add(user.idOriginal));
    comments.forEach(comment => {
      ids.add(comment.userId);
      comment.replies.forEach(reply => ids.add(reply.userId));
    });
    return [...ids].filter(id => /^\d+$/.test(id) && id !== me.id && !known.has(id) && !asked.current.has(id)).join(',');
  }, [query.isSuccess, query.data, users, comments, me.id]);

  const {refetch, dataUpdatedAt} = query;
  useEffect(() => {
    if (!unknown) return;
    const timer = window.setTimeout(() => {
      unknown.split(',').forEach(id => asked.current.add(id));
      void refetch();
    }, Math.max(0, dataUpdatedAt + PEOPLE_REFRESH_MS - Date.now()));
    return () => window.clearTimeout(timer);
  }, [unknown, dataUpdatedAt, refetch]);
}
