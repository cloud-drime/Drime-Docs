import {useMemo, useState} from 'react';
import {Button, Option, Select} from '../../../ui';
import {message, Trans, useTrans} from '../../../i18n';
import {useEngine} from '../../../engine/engine-context';
import {useCommandRunner} from '../../../commands/command-context';
import {AnchorChip} from '../../../comments/comment-composer';
import {CommentsPanelFrame} from '../../../comments/comments-panel';
import {useCanComment, useCommentFocus, useDocComments, useReviewHost} from '../../../comments/store';
import {useSlideState} from '../slide-state';
import {SlideNumber, SlidePlace} from './place';

const ALL_SLIDES = 'all';
const CURRENT_SLIDE = 'current';
const PRESENTATION = 'presentation';
const LIST_PROPS = {'data-slides-comment-list': true};

export function SlidesCommentsPanel() {
  const engine = useEngine();
  const run = useCommandRunner();
  const host = useReviewHost();
  const {trans} = useTrans();
  const canComment = useCanComment();
  const comments = useDocComments();
  const focus = useCommentFocus();
  const current = useSlideState(state => state.current);
  const [scope, setScope] = useState<string>(ALL_SLIDES);

  const slides = useMemo(() => [...new Set(comments.flatMap(comment => (comment.slide == null ? [] : [comment.slide])))].sort((a, b) => a - b), [comments]);

  const inScope = useMemo(() => {
    if (scope === ALL_SLIDES) return comments;
    if (scope === PRESENTATION) return comments.filter(comment => comment.unattached);
    const slide = scope === CURRENT_SLIDE ? current : Number(scope);
    return comments.filter(comment => comment.slide === slide);
  }, [comments, scope, current]);

  return (
    <CommentsPanelFrame
      settingsKey="slides"
      defaultSort="position-asc"
      comments={inScope}
      selectedIds={focus.ids}
      canComment={canComment}
      emptyHint={canComment ? <Trans message="Select a slide or an object and add a comment, or mention someone with @." /> : <Trans message="Comments on this presentation appear here." />}
      emptyAction={
        canComment ? (
          <Button variant="flat" color="primary" size="xs" radius="rounded-[10px]" onClick={() => run('review.add-comment')}>
            <Trans message="Add a comment" />
          </Button>
        ) : undefined
      }
      scope={
        <div className="flex-shrink-0 px-14 pt-16">
          <Select aria-label={trans(message('Slides'))} selectedValue={scope} onSelectionChange={value => setScope(String(value))}>
            {[
              <Option key={ALL_SLIDES} value={ALL_SLIDES}>
                <Trans message="All slides" />
              </Option>,
              <Option key={CURRENT_SLIDE} value={CURRENT_SLIDE}>
                <Trans message="Current slide" />
              </Option>,
              ...slides.map(slide => (
                <Option key={slide} value={String(slide)} textLabel={trans(message('Slide :number', {values: {number: slide + 1}}))}>
                  <SlideNumber slide={slide} />
                </Option>
              )),
              ...(comments.some(comment => comment.unattached)
                ? [
                    <Option key={PRESENTATION} value={PRESENTATION}>
                      <Trans message="Whole presentation" />
                    </Option>,
                  ]
                : []),
            ]}
          </Select>
        </div>
      }
      listProps={LIST_PROPS}
      threadHeader={comment => <SlidePlace slide={comment.unattached ? null : comment.slide} object={comment.object} />}
      navigable={comment => !comment.unattached}
      composer={{
        target: 'slide',
        context: (
          <span data-slides-composer-target>
            <AnchorChip>
              <SlideNumber slide={current} />
            </AnchorChip>
          </span>
        ),
        onSubmit: text => {
          void host('reviewCommentAdd', {text, slide: current, show: false});
          engine.focus();
        },
      }}
    />
  );
}
