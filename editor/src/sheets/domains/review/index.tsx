import {cmd} from '../../../commands/command';
import {message} from '../../../i18n';
import {CommentComposer} from '../../../comments/comment-composer';
import {usePeopleRefresh} from '../../../comments/store';
import {lazyComponent} from '../../../shell/deferred';
import type {SheetsDomain} from '../domain';
import {linkDialog, REVIEW_COMMANDS} from './commands';
import {OverlayCards, SheetsReviewOverlays} from './overlays';

const SheetsCommentsPanel = lazyComponent(() => import('./comments-panel').then(module => module.SheetsCommentsPanel));

function ReviewRuntime() {
  usePeopleRefresh();
  return <SheetsReviewOverlays />;
}

export const reviewDomain: SheetsDomain = {
  commands: REVIEW_COMMANDS,
  subscriptions: [],
  panels: {comments: SheetsCommentsPanel},
  menus: {
    insert: [cmd('insert.link'), cmd('review.add-comment', {label: message('Comment')})],
  },
  runtime: ReviewRuntime,
  preload: () => [CommentComposer, SheetsCommentsPanel, linkDialog, OverlayCards].forEach(part => part.preload()),
};
