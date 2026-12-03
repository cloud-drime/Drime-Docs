import type {SlidesDomain} from './domain';
import {homeDomain} from './home';
import {fileDomain} from './file';
import {viewDomain} from './view';
import {slidesDomain} from './slides';
import {insertDomain} from './insert';
import {objectsDomain} from './objects';
import {linksDomain} from './links';
import {reviewDomain} from './review';
import {motionDomain} from './motion';
import {chartsDomain} from './charts';

export const SLIDES_DOMAINS: SlidesDomain[] = [homeDomain, fileDomain, viewDomain, slidesDomain, insertDomain, objectsDomain, linksDomain, chartsDomain, reviewDomain, motionDomain];
