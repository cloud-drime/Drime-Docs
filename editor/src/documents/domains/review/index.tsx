import {cmd} from '../../../commands/command';
import {lazyComponent} from '../../../shell/deferred';
import type {DocsDomain} from '../domain';
import {REVIEW_COMMANDS, REVIEW_MENU, reviewDialogs} from './review-commands';
import {ReviewBalloon} from './review-overlays';
import {CommentComposer} from '../../../comments/comment-composer';

export {ModeSelector} from './mode-selector';
export {AddCommentToolButton, ReviewHeaderActions} from './header-actions';

const CommentsPanel = lazyComponent(() => import('./comments-panel').then(module => module.CommentsPanel));
const ReviewPanel = lazyComponent(() => import('./review-panel').then(module => module.ReviewPanel));
const ChatPanel = lazyComponent(() => import('./chat-panel').then(module => module.ChatPanel));

export const reviewDomain: DocsDomain = {
  commands: REVIEW_COMMANDS,
  subscriptions: [],
  panels: {comments: CommentsPanel, review: ReviewPanel, chat: ChatPanel},
  menus: {
    review: REVIEW_MENU,
    view: [cmd('review.comments-panel')],
    tools: [cmd('review.chat-panel')],
  },
  preload() {
    CommentComposer.preload();
    reviewDialogs.preload();
    [ReviewBalloon, CommentsPanel, ReviewPanel, ChatPanel].forEach(part => part.preload());
  },
};
