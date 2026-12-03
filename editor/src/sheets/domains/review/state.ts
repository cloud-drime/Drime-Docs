import {useEngineValue} from '../../../engine/engine-context';

interface CellRect {
  x: number;
  y: number;
  right: number;
  bottom: number;
}

interface ActiveLink {
  url: string;
  tooltip: string;
  location: string;
  internal: boolean;
}

export interface ActiveCell extends Partial<CellRect> {
  canComment: boolean;
  existing: string | null;
  cell: string;
  sheet: number;
  sheetName: string;
  link?: ActiveLink | null;
  editing?: boolean;
}

export interface CommentPoint {
  ids: string[];
  x: number;
  y: number;
  leftX: number;
}

interface LinkHover {
  type: 'web' | 'range';
  url: string;
  tooltip: string;
  location: string;
  fromShape: boolean;
  x: number;
  y: number;
}

export interface CommentDisplay {
  marks: boolean;
  resolved: boolean;
}

export interface ComposerRequest extends ActiveCell {
  at: number;
}

export const COMPOSER_KEY = 'cell:comment-composer';
export const REPLY_KEY = 'cell:comment-reply';

const NO_DISPLAY: CommentDisplay = {marks: true, resolved: false};

export function useActiveCell(): ActiveCell | null {
  return useEngineValue('cell:active-cell', args => (args[0] ?? null) as ActiveCell | null, null);
}

export function useCommentHover(): CommentPoint | null {
  return useEngineValue('cell:comment-hover', args => (args[0] ?? null) as CommentPoint | null, null);
}

export function useLinkHover(): LinkHover | null {
  return useEngineValue('cell:link-hover', args => (args[0] ?? null) as LinkHover | null, null);
}

export function useCommentDisplay(): CommentDisplay {
  return useEngineValue('cell:comment-display', args => (args[0] ?? NO_DISPLAY) as CommentDisplay, NO_DISPLAY);
}

export function useComposerRequest(): ComposerRequest | null {
  return useEngineValue(COMPOSER_KEY, args => (args[0] ?? null) as ComposerRequest | null, null);
}

export function useReplyRequest(): {id: string; at: number} | null {
  return useEngineValue(REPLY_KEY, args => (args[0] ?? null) as {id: string; at: number} | null, null);
}
