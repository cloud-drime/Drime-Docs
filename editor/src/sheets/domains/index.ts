import type {SheetsDomain} from './domain';
import {homeDomain} from './home';
import {fileDomain} from './file';
import {viewDomain} from './view';
import {formulaDomain} from './formula';
import {tabsDomain} from './tabs';
import {dataDomain} from './data';
import {chartsDomain} from './charts';
import {cellsDomain} from './cells';
import {contextDomain} from './context';
import {insertDomain} from './insert';
import {formatDomain} from './format';
import {reviewDomain} from './review';

export const SHEETS_DOMAINS: SheetsDomain[] = [homeDomain, fileDomain, viewDomain, formulaDomain, tabsDomain, dataDomain, chartsDomain, cellsDomain, contextDomain, insertDomain, formatDomain, reviewDomain];
