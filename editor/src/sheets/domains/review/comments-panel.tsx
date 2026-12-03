import {useMemo, useState} from 'react';
import {Button, Option, Select, Tooltip} from '../../../ui';
import {message, Trans, useTrans} from '../../../i18n';
import {useCommandRunner} from '../../../commands/command-context';
import {AnchorChip} from '../../../comments/comment-composer';
import {CommentsPanelFrame} from '../../../comments/comments-panel';
import {DocComment, useCanComment, useCommentFocus, useDocComments, useReviewHost} from '../../../comments/store';
import {useActiveCell} from './state';

const ALL_SHEETS = 'all';
const CURRENT_SHEET = 'current';
const WORKBOOK = 'workbook';
const LIST_PROPS = {'data-sheets-comment-list': true};

function ThreadPlace({comment}: {comment: DocComment}) {
  if (comment.unattached) {
    return (
      <p className="mb-8 text-xs text-muted">
        <Trans message="Whole workbook" />
      </p>
    );
  }
  return (
    <p className="mb-8 flex min-w-0 items-center gap-6 text-xs text-muted" data-sheets-comment-place>
      <span className="truncate font-medium text-main">{comment.sheetName}</span>
      <span aria-hidden>·</span>
      <span className="flex-shrink-0">{comment.cell}</span>
      {comment.value && (
        <>
          <span aria-hidden>·</span>
          <span className="truncate">{comment.value}</span>
        </>
      )}
    </p>
  );
}

export function SheetsCommentsPanel() {
  const run = useCommandRunner();
  const host = useReviewHost();
  const {trans} = useTrans();
  const canComment = useCanComment();
  const comments = useDocComments();
  const focus = useCommentFocus();
  const active = useActiveCell();
  const [scope, setScope] = useState<string>(ALL_SHEETS);
  const [onWorkbook, setOnWorkbook] = useState(false);

  const sheets = useMemo(() => {
    const seen = new Map<number, string>();
    comments.forEach(comment => {
      if (comment.sheet != null && !seen.has(comment.sheet)) seen.set(comment.sheet, comment.sheetName ?? '');
    });
    return [...seen.entries()].sort((a, b) => a[0] - b[0]);
  }, [comments]);

  const inScope = useMemo(() => {
    if (scope === ALL_SHEETS) return comments;
    if (scope === WORKBOOK) return comments.filter(comment => comment.unattached);
    const sheet = scope === CURRENT_SHEET ? active?.sheet : Number(scope);
    return comments.filter(comment => comment.sheet === sheet);
  }, [comments, scope, active?.sheet]);

  const target = onWorkbook || !active?.cell ? null : active;

  return (
    <CommentsPanelFrame
      settingsKey="sheets"
      defaultSort="position-asc"
      comments={inScope}
      selectedIds={focus.ids}
      canComment={canComment}
      emptyHint={canComment ? <Trans message="Select a cell and add a comment, or mention someone with @." /> : <Trans message="Comments on this spreadsheet appear here." />}
      emptyAction={
        canComment ? (
          <Button variant="flat" color="primary" size="xs" radius="rounded-[10px]" onClick={() => run('review.add-comment')}>
            <Trans message="Add a comment" />
          </Button>
        ) : undefined
      }
      scope={
        <div className="flex-shrink-0 px-14 pt-12">
          <Select aria-label={trans(message('Sheets'))} selectedValue={scope} onSelectionChange={value => setScope(String(value))}>
            {[
              <Option key={ALL_SHEETS} value={ALL_SHEETS}>
                <Trans message="All sheets" />
              </Option>,
              <Option key={CURRENT_SHEET} value={CURRENT_SHEET}>
                <Trans message="Current sheet" />
              </Option>,
              ...sheets.map(([index, name]) => (
                <Option key={index} value={String(index)} textLabel={name}>
                  {name}
                </Option>
              )),
              ...(comments.some(comment => comment.unattached)
                ? [
                    <Option key={WORKBOOK} value={WORKBOOK}>
                      <Trans message="Whole workbook" />
                    </Option>,
                  ]
                : []),
            ]}
          </Select>
        </div>
      }
      listProps={LIST_PROPS}
      threadHeader={comment => <ThreadPlace comment={comment} />}
      navigable={comment => !comment.unattached}
      composer={{
        target: target ? 'cell' : 'workbook',
        context: (
          <Tooltip label={target ? <Trans message="Comment on the whole workbook" /> : <Trans message="Comment on the selected cell" />} placement="top" delay={300}>
            <button type="button" className="max-w-full" data-sheets-composer-target onClick={() => setOnWorkbook(value => !value)}>
              <AnchorChip>{target ? `${target.sheetName} · ${target.cell}` : <Trans message="Whole workbook" />}</AnchorChip>
            </button>
          </Tooltip>
        ),
        onSubmit: text => {
          void host('reviewCommentAdd', {text, documentFlag: !target, show: !!target});
          setOnWorkbook(false);
        },
      }}
    />
  );
}
