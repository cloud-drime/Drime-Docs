import type {EngineDocumentType} from '../host';
import {matches, PHONE_QUERY, SHORT_QUERY, TOUCH_QUERY} from '../shell/responsive';

const TOUCH_ENGINES: ReadonlySet<EngineDocumentType> = new Set<EngineDocumentType>(['cell']);

export function engineTouchMode(documentType: EngineDocumentType): boolean {
  return TOUCH_ENGINES.has(documentType) && matches(TOUCH_QUERY) && (matches(PHONE_QUERY) || matches(SHORT_QUERY));
}
