import {type EngineHandle, useEngineValue} from '../../../engine/engine-context';

export interface HomeState {
  ready: boolean;
  paragraphLocked: boolean;
  headerLocked: boolean;
  imageLocked: boolean;
  inHeader: boolean;
  inChart: boolean;
  inEquation: boolean;
  equationCommon: boolean;
  inImage: boolean;
  inPara: boolean;
  inTable: boolean;
  canAddTable: boolean;
  canAddImage: boolean;
  inSmartArt: boolean;
  inSmartArtInternal: boolean;
  docLockViewText: boolean;
  docLockViewPara: boolean;
  docLockViewIns: boolean;
  docLockCommentsText: boolean;
  docLockCommentsPara: boolean;
  docLockCommentsIns: boolean;
  docLockForms: boolean;
  docLockReview: boolean;
  richDelLock: boolean;
  richEditLock: boolean;
  plainDelLock: boolean;
  plainEditLock: boolean;
  inControl: boolean;
  controlPlain: boolean;
  contentLocked: boolean;
  fixedForm: boolean;
  inFootnote: boolean;
  canAddQuotedComment: boolean;
  lostConnect: boolean;
  previewReview: boolean;
  dropCap: {enabled: boolean; advancedDisabled: boolean; value: number};
  listLevel: number;
  bulletsPressed: boolean;
  numbersPressed: boolean;
  inList: boolean;
  highlight: string | null;
  mixed: {bold: boolean; italic: boolean; underline: boolean; strikeout: boolean; size: boolean; font: boolean};
  haveSpaceBefore: boolean;
  haveSpaceAfter: boolean;
  contextualSpacing: boolean;
  keepNext: boolean;
  keepLines: boolean;
  widowControl: boolean;
  rtl: boolean;
  canCopy: boolean;
}

const EMPTY: HomeState = {
  ready: false,
  paragraphLocked: false,
  headerLocked: false,
  imageLocked: false,
  inHeader: false,
  inChart: false,
  inEquation: false,
  equationCommon: false,
  inImage: false,
  inPara: false,
  inTable: false,
  canAddTable: false,
  canAddImage: false,
  inSmartArt: false,
  inSmartArtInternal: false,
  docLockViewText: false,
  docLockViewPara: false,
  docLockViewIns: false,
  docLockCommentsText: false,
  docLockCommentsPara: false,
  docLockCommentsIns: false,
  docLockForms: false,
  docLockReview: false,
  richDelLock: false,
  richEditLock: false,
  plainDelLock: false,
  plainEditLock: false,
  inControl: false,
  controlPlain: false,
  contentLocked: false,
  fixedForm: false,
  inFootnote: false,
  canAddQuotedComment: false,
  lostConnect: false,
  previewReview: false,
  dropCap: {enabled: false, advancedDisabled: true, value: -1},
  listLevel: -1,
  bulletsPressed: false,
  numbersPressed: false,
  inList: false,
  highlight: null,
  mixed: {bold: false, italic: false, underline: false, strikeout: false, size: false, font: false},
  haveSpaceBefore: false,
  haveSpaceAfter: false,
  contextualSpacing: false,
  keepNext: false,
  keepLines: false,
  widowControl: false,
  rtl: false,
  canCopy: true,
};

export function useHomeState<T>(select: (state: HomeState) => T): T {
  return useEngineValue('docs:home:state', args => select((args[0] as HomeState) ?? EMPTY), select(EMPTY));
}

const base = (s: HomeState) =>
  !s.ready || s.paragraphLocked || s.headerLocked || s.richEditLock || s.previewReview || s.lostConnect || s.docLockForms;

export const textLocked = (s: HomeState) => base(s) || s.plainEditLock || s.docLockViewText || s.docLockCommentsText;
export const scriptLocked = (s: HomeState) => textLocked(s) || s.inEquation;
export const highlightLocked = (s: HomeState) => textLocked(s) || s.inChart || s.inSmartArt || s.inSmartArtInternal;
export const clearLocked = highlightLocked;
export const stylesLocked = highlightLocked;
export const alignLocked = (s: HomeState) => base(s) || s.plainEditLock || s.docLockViewPara || s.docLockCommentsPara || s.fixedForm;
export const indentLocked = (s: HomeState) => base(s) || s.inSmartArtInternal || s.docLockViewPara || s.docLockCommentsPara || s.fixedForm;
export const lineSpaceLocked = (s: HomeState) => !s.inPara || base(s) || s.docLockViewPara || s.docLockCommentsPara || s.fixedForm;
export const listLocked = (s: HomeState) =>
  base(s) || s.plainEditLock || s.inChart || s.inSmartArt || s.inSmartArtInternal || s.docLockViewPara || s.docLockCommentsPara || s.fixedForm;
export const pasteLocked = (s: HomeState) => base(s) || s.plainEditLock || s.docLockViewIns || s.docLockCommentsIns;
export const paintLocked = (s: HomeState) => !s.ready || s.previewReview || s.lostConnect || s.docLockForms;
export const historyLocked = (s: HomeState) => !s.ready || s.previewReview || s.lostConnect;
export const dropCapLocked = (s: HomeState) => base(s) || s.plainEditLock || s.docLockViewPara || s.docLockCommentsPara || s.controlPlain || s.inEquation;

export const PARA_MARKS_KEY = 'docs.showHiddenChars';

const PREVIEW_TIMEOUT_MS = 8000;

let previewSeq = 0;

export function requestPreview(engine: EngineHandle, method: string, ...args: unknown[]): Promise<(string | null)[]> {
  const requestId = `home-${++previewSeq}`;
  return new Promise(resolve => {
    const timer = window.setTimeout(() => {
      off();
      resolve([]);
    }, PREVIEW_TIMEOUT_MS);
    const off = engine.store.subscribe('docs:home:preview', () => {
      const reply = engine.store.get('docs:home:preview')?.[0] as {requestId: string; images: (string | null)[]} | undefined;
      if (reply?.requestId !== requestId) return;
      window.clearTimeout(timer);
      off();
      resolve(reply.images);
    });
    void engine.client.host(method, requestId, ...args).catch(() => {
      window.clearTimeout(timer);
      off();
      resolve([]);
    });
  });
}

export function readHomeState(engine: EngineHandle): HomeState {
  return (engine.store.get('docs:home:state')?.[0] as HomeState) ?? EMPTY;
}
