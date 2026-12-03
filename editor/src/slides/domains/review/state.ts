import {useEngineValue} from '../../../engine/engine-context';
import {type CommentObject} from '../../../comments/store';

export interface SlideAnchor {
  canComment: boolean;
  slide: number;
  object: CommentObject | null;
  x?: number;
  leftX?: number;
  y?: number;
}

export interface ComposerRequest extends SlideAnchor {
  at: number;
}

export interface CommentDisplay {
  resolved: boolean;
}

export const COMPOSER_KEY = 'slide:comment-composer';
export const DISPLAY_KEY = 'slide:comment-display';
export const NO_DISPLAY: CommentDisplay = {resolved: false};

const NO_COUNTS: number[] = [];

export function useCommentDisplay(): CommentDisplay {
  return useEngineValue(DISPLAY_KEY, args => (args[0] ?? NO_DISPLAY) as CommentDisplay, NO_DISPLAY);
}

export function useComposerRequest(): ComposerRequest | null {
  return useEngineValue(COMPOSER_KEY, args => (args[0] ?? null) as ComposerRequest | null, null);
}

export function useCommentCounts(): number[] {
  return useEngineValue('slide:comment-counts', args => (args[0] ?? NO_COUNTS) as number[], NO_COUNTS);
}
