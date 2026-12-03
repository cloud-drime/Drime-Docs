import {ReactNode} from 'react';
import clsx from 'clsx';
import {CheckIcon, FilterIcon, MoreCircleIcon} from '@drime-docs/icons';
import {IconButton, Menu, MenuItem, MenuSection, MenuTrigger} from '../ui';
import {message, MessageDescriptor, Trans, useTrans} from '../i18n';
import {EmptyArtwork} from './empty-artwork';
import {DocComment, useReviewHost, useReviewState} from './store';

export type StatusFilter = 'open' | 'resolved' | 'all';
export type SortMode = 'date-desc' | 'date-asc' | 'author-asc' | 'author-desc' | 'position-asc' | 'position-desc';

export function readSetting<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  try {
    const value = localStorage.getItem(key) as T | null;
    return value && allowed.includes(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

export function writeSetting(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

export function sortComments(list: DocComment[], sort: SortMode): DocComment[] {
  const direction = sort.endsWith('asc') ? 1 : -1;
  const compare = sort.startsWith('position')
    ? (a: DocComment, b: DocComment) => direction * (a.position - b.position)
    : sort.startsWith('author')
      ? (a: DocComment, b: DocComment) => direction * a.userName.localeCompare(b.userName)
      : (a: DocComment, b: DocComment) => direction * ((a.time ?? 0) - (b.time ?? 0));
  return [...list].sort(compare);
}

export const FILTERS: StatusFilter[] = ['open', 'resolved', 'all'];
export const SORTS: {value: SortMode; label: MessageDescriptor}[] = [
  {value: 'date-desc', label: message('Newest')},
  {value: 'date-asc', label: message('Oldest')},
  {value: 'position-asc', label: message('From top')},
  {value: 'position-desc', label: message('From bottom')},
  {value: 'author-asc', label: message('Author A to Z')},
  {value: 'author-desc', label: message('Author Z to A')},
];

export function statusCounts(comments: DocComment[]): Record<StatusFilter, number> {
  const resolved = comments.filter(comment => comment.solved).length;
  return {all: comments.length, open: comments.length - resolved, resolved};
}

export function matchesStatus(comment: DocComment, filter: StatusFilter) {
  return filter === 'all' || (filter === 'open' ? !comment.solved : comment.solved);
}

interface FilterMenuProps {
  filter: StatusFilter;
  sort: SortMode;
  counts: Record<StatusFilter, number>;
  onFilter: (f: StatusFilter) => void;
  onSort: (s: SortMode) => void;
  sections?: ReactNode;
  onOther?: (value: string) => void;
  active?: boolean;
}

export function CommentsFilterMenu({filter, sort, counts, onFilter, onSort, sections, onOther, active}: FilterMenuProps) {
  const {trans} = useTrans();
  const check = (on: boolean) => (on ? <CheckIcon size="sm" /> : undefined);
  return (
    <MenuTrigger
      placement="bottom-end"
      onItemSelected={value => {
        const [kind, choice] = String(value).split(':');
        if (kind === 'filter') onFilter(choice as StatusFilter);
        else if (kind === 'sort') onSort(choice as SortMode);
        else onOther?.(String(value));
      }}
    >
      <IconButton size="sm" aria-label={trans(message('Filter comments'))} className={clsx('text-main', (filter !== 'open' || active) && 'bg-hover')} data-docs-comments-filter={filter}>
        <FilterIcon size="sm" />
      </IconButton>
      <Menu>
        <MenuSection label={<Trans message="Show" />}>
          {FILTERS.map(value => (
            <MenuItem key={value} value={`filter:${value}`} endSection={check(filter === value)}>
              {value === 'open' ? (
                <Trans message="Open (:count)" values={{count: counts.open}} />
              ) : value === 'resolved' ? (
                <Trans message="Resolved (:count)" values={{count: counts.resolved}} />
              ) : (
                <Trans message="All (:count)" values={{count: counts.all}} />
              )}
            </MenuItem>
          ))}
        </MenuSection>
        {sections}
        <MenuSection label={<Trans message="Sort by" />}>
          {SORTS.map(item => (
            <MenuItem key={item.value} value={`sort:${item.value}`} endSection={check(sort === item.value)}>
              <Trans {...item.label} />
            </MenuItem>
          ))}
        </MenuSection>
      </Menu>
    </MenuTrigger>
  );
}

export function CommentsBulkMenu() {
  const {trans} = useTrans();
  const host = useReviewHost();
  const {capabilities} = useReviewState();
  return (
    <MenuTrigger
      placement="bottom-end"
      onItemSelected={value => {
        const [action, scope] = String(value).split(':');
        void host(action === 'resolve' ? 'reviewCommentsResolveAll' : 'reviewCommentsRemoveAll', {scope});
      }}
    >
      <IconButton size="sm" aria-label={trans(message('More'))} className="text-main">
        <MoreCircleIcon size="sm" />
      </IconButton>
      <Menu>
        <MenuSection>
          <MenuItem value="resolve:current">
            <Trans message="Resolve current comments" />
          </MenuItem>
          <MenuItem value="resolve:my">
            <Trans message="Resolve my comments" />
          </MenuItem>
          <MenuItem value="resolve:all">
            <Trans message="Resolve all comments" />
          </MenuItem>
        </MenuSection>
        <MenuSection>
          <MenuItem value="remove:current">
            {capabilities.canDeleteComments ? <Trans message="Remove current comments" /> : <Trans message="Remove my current comments" />}
          </MenuItem>
          <MenuItem value="remove:my">
            <Trans message="Remove my comments" />
          </MenuItem>
          {capabilities.canDeleteComments && (
            <MenuItem value="remove:all">
              <Trans message="Remove all comments" />
            </MenuItem>
          )}
        </MenuSection>
      </Menu>
    </MenuTrigger>
  );
}

export function CommentsEmptyState({title, body, action}: {title: ReactNode; body: ReactNode; action?: ReactNode}) {
  return (
    <div className="flex h-full flex-col items-center justify-center px-20 py-24 text-center" data-docs-comments-empty>
      <EmptyArtwork />
      <p className="text-sm font-medium text-main">{title}</p>
      <p className="mt-4 text-xs text-muted">{body}</p>
      {action && <div className="mt-12">{action}</div>}
    </div>
  );
}
