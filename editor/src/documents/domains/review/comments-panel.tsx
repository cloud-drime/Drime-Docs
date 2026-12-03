import {useEffect, useState} from 'react';
import {Trans} from '../../../i18n';
import {useEngine} from '../../../engine/engine-context';
import {AnchorChip} from '../../../comments/comment-composer';
import {CommentsPanelFrame} from '../../../comments/comments-panel';
import {useCommentAnchor, useCommentFocus, useDocComments, useDocumentComposerRequest, useReviewHost, useReviewState} from './review-store';

const NONE: string[] = [];

export function CommentsPanel() {
  const engine = useEngine();
  const host = useReviewHost();
  const state = useReviewState();
  const comments = useDocComments();
  const anchor = useCommentAnchor();
  const focus = useCommentFocus();
  const documentRequest = useDocumentComposerRequest();
  const [onDocument, setOnDocument] = useState(false);
  const [focusToken, setFocusToken] = useState<number | null>(null);
  const wholeDocument = onDocument || !anchor.visible;

  useEffect(() => {
    if (!documentRequest) return;
    setOnDocument(true);
    setFocusToken(documentRequest);
    engine.store.set('docs:review:document-composer', null);
  }, [documentRequest, engine]);

  return (
    <CommentsPanelFrame
      settingsKey="docs"
      defaultSort="date-desc"
      comments={comments}
      selectedIds={focus.hint ? NONE : focus.ids}
      canComment={state.canUseComments}
      emptyHint={state.canUseComments ? <Trans message="Select text and add a comment, or write about the whole document below." /> : <Trans message="Comments on this document appear here." />}
      navigable={comment => comment.quote !== null}
      composer={{
        target: wholeDocument ? 'document' : 'selection',
        focusToken,
        context: <AnchorChip>{wholeDocument ? <Trans message="Whole document" /> : anchor.quote ? `“${anchor.quote}”` : <Trans message="Selection" />}</AnchorChip>,
        onSubmit: text => {
          void host('reviewCommentAdd', {text, documentFlag: wholeDocument});
          setOnDocument(false);
          engine.focus();
        },
      }}
    />
  );
}
