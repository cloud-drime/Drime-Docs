import {deferred, placeholder} from './deferred';

export const LazyTableGridPicker = deferred(() => import('./table-grid-picker').then(module => module.TableGridPicker), () => placeholder(216, 198));
