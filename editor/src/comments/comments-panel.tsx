import {ReactNode, useEffect, useMemo, useRef, useState} from 'react';
import clsx from 'clsx';
import {CommentsIcon} from '@drime-docs/icons';
import {message, Trans} from '../i18n';
import {useEngine} from '../engine/engine-context';
import {useCommandRunner} from '../commands/command-context';
import {Loader} from '../shell/loader';
import {PanelHeader} from '../shell/panels/panel-header';
import {COMPOSER_INSET, CommentComposer} from './comment-composer';
import {CommentThread} from './comment-thread';
import {
  CommentsBulkMenu,
  CommentsEmptyState,
  CommentsFilterMenu,
  FILTERS,
  matchesStatus,
  readSetting,
  type SortMode,
  SORTS,
  sortComments,
  type StatusFilter,
  statusCounts,
  writeSetting,
} from './panel-parts';
import {type DocComment, useReviewHost, useReviewState} from './store';

interface CommentsPanelComposer {
  target: string;
  context: ReactNode;
  focusToken?: number | null;
  onSubmit: (text: string) => void;
}

interface CommentsPanelFrameProps {
  settingsKey: string;
  defaultSort: SortMode;
  comments: DocComment[];
  selectedIds: string[];
  canComment: boolean;
  emptyHint: ReactNode;
  emptyAction?: ReactNode;
  scope?: ReactNode;
  listProps?: Record<`data-${string}`, boolean>;
  threadHeader?: (comment: DocComment) => ReactNode;
  navigable: (comment: DocComment) => boolean;
  composer: CommentsPanelComposer;
}

export function CommentsPanelFrame({
  settingsKey,
  defaultSort,
  comments,
  selectedIds,
  canComment,
  emptyHint,
  emptyAction,
  scope,
  listProps,
  threadHeader,
  navigable,
  composer,
}: CommentsPanelFrameProps) {
  const engine = useEngine();
  const run = useCommandRunner();
  const host = useReviewHost();
  const state = useReviewState();
  const sortKey = `${settingsKey}.comments.sort`;
  const filterKey = `${settingsKey}.comments.filter`;
  const [filter, setFilter] = useState<StatusFilter>(() => readSetting(filterKey, FILTERS, 'open'));
  const [sort, setSort] = useState<SortMode>(() => readSetting(sortKey, SORTS.map(item => item.value), defaultSort));
  const listRef = useRef<HTMLDivElement>(null);
  const selectedId = selectedIds[0] ?? null;

  useEffect(() => {
    engine.store.set('docs:review:comments-panel', true);
    return () => engine.store.set('docs:review:comments-panel', false);
  }, [engine]);

  const counts = useMemo(() => statusCounts(comments), [comments]);
  const visible = useMemo(() => sortComments(comments.filter(comment => matchesStatus(comment, filter)), sort), [comments, filter, sort]);

  useEffect(() => {
    if (!selectedId) return;
    listRef.current?.querySelector(`[data-docs-comment="${CSS.escape(selectedId)}"]`)?.scrollIntoView({block: 'nearest', behavior: 'smooth'});
  }, [selectedId, visible.length]);

  const changeFilter = (next: StatusFilter) => {
    setFilter(next);
    writeSetting(filterKey, next);
  };
  const changeSort = (next: SortMode) => {
    setSort(next);
    writeSetting(sortKey, next);
  };

  return (
    <div className="flex h-full min-h-0 flex-auto flex-col text-main" data-docs-comments-panel>
      <PanelHeader
        icon={<CommentsIcon size="sm" />}
        title={<Trans message="Comments" />}
        meta={counts.open > 0 ? `(${counts.open})` : undefined}
        closeLabel={message('Close comments')}
        onClose={() => run('review.comments-panel')}
        actions={
          <>
            <CommentsFilterMenu filter={filter} sort={sort} counts={counts} onFilter={changeFilter} onSort={changeSort} />
            {state.canUseComments && <CommentsBulkMenu />}
          </>
        }
      />

      {scope}

      <div ref={listRef} className="docs-scrollbar min-h-0 flex-auto overflow-y-auto" {...listProps}>
        {!state.ready ? (
          <div className="flex h-full items-center justify-center">
            <Loader />
          </div>
        ) : visible.length === 0 ? (
          comments.length === 0 || (filter === 'open' && counts.resolved === comments.length) ? (
            <CommentsEmptyState
              title={comments.length === 0 ? <Trans message="No comments yet" /> : <Trans message="Every comment is resolved" />}
              body={emptyHint}
              action={
                counts.resolved > 0 ? (
                  <button type="button" className="text-xs font-medium text-muted hover:text-main" onClick={() => changeFilter('resolved')}>
                    <Trans message="View resolved comments" />
                  </button>
                ) : (
                  emptyAction
                )
              }
            />
          ) : (
            <CommentsEmptyState title={<Trans message="No comments match this filter" />} body={<Trans message="Change the filter to see the others." />} />
          )
        ) : (
          <div className="flex flex-col gap-2 px-10 py-8">
            {visible.map(comment => (
              <CommentThread
                key={comment.id}
                comment={comment}
                header={threadHeader?.(comment)}
                selected={selectedIds.includes(comment.id)}
                canUse={canComment}
                onSelect={navigable(comment) ? () => void host('reviewCommentGoTo', {id: comment.id}) : undefined}
              />
            ))}
          </div>
        )}
      </div>

      {canComment && (
        <div className={clsx('flex-shrink-0', COMPOSER_INSET)} data-docs-comments-composer={composer.target}>
          <CommentComposer
            variant="panel"
            placeholder={message('Leave your comment…')}
            focusToken={composer.focusToken}
            context={composer.context}
            onSubmit={text => {
              composer.onSubmit(text);
              if (filter === 'resolved') changeFilter('open');
            }}
          />
        </div>
      )}
    </div>
  );
}
