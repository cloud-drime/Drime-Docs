import type {DocsDomain} from './domain';
import {homeDomain} from './home';
import {tablesDomain} from './tables';
import {mediaDomain} from './media';
import {referencesDomain} from './references';
import {layoutDomain} from './layout';
import {fileDomain} from './file';
import {viewDomain} from './view';
import {reviewDomain} from './review';
import {contextDomain} from './context';
import {navigationDomain} from './navigation';
import {extensionsDomain} from './extensions';
import {emojiDomain} from './emoji';
import {autoFormatDomain} from './auto-format';
import {docTabsDomain} from './doc-tabs';

export const DOCS_DOMAINS: DocsDomain[] = [homeDomain, tablesDomain, mediaDomain, referencesDomain, layoutDomain, fileDomain, viewDomain, reviewDomain, contextDomain, navigationDomain, docTabsDomain, emojiDomain, extensionsDomain, autoFormatDomain];
