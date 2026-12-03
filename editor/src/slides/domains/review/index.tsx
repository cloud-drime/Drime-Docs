import {cmd, sep} from '../../../commands/command';
import {message} from '../../../i18n';
import {CommentComposer} from '../../../comments/comment-composer';
import {usePeopleRefresh} from '../../../comments/store';
import {lazyComponent} from '../../../shell/deferred';
import type {SlidesDomain} from '../domain';
import {REVIEW_COMMANDS} from './commands';
import {OverlayCards, SlidesReviewOverlays} from './overlays';

const SlidesCommentsPanel = lazyComponent(() => import('./comments-panel').then(module => module.SlidesCommentsPanel));

const ADD_COMMENT = cmd('review.add-comment');

function ReviewRuntime() {
  usePeopleRefresh();
  return <SlidesReviewOverlays />;
}

export const reviewDomain: SlidesDomain = {
  commands: REVIEW_COMMANDS,
  subscriptions: [],
  panels: {comments: SlidesCommentsPanel},
  menus: {
    insert: [cmd('review.add-comment', {label: message('Comment')})],
    view: [cmd('review.comments-panel'), cmd('review.resolved-comments')],
    canvas: [sep, ADD_COMMENT],
    thumbnail: [sep, ADD_COMMENT],
  },
  runtime: ReviewRuntime,
  preload: () => [CommentComposer, SlidesCommentsPanel, OverlayCards].forEach(part => part.preload()),
};
