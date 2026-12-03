import {lazyModule} from '../../../shell/deferred';

export const calculatedItemsDialogs = lazyModule(() => import('./dialogs/calculated-items-dialog'));
export const choiceDialogs = lazyModule(() => import('./dialogs/choice-dialog'));
export const cleanupDialogs = lazyModule(() => import('./dialogs/cleanup-dialogs'));
export const dropdownDialog = lazyModule(() => import('./dialogs/dropdown-dialog'));
export const externalLinksDialog = lazyModule(() => import('./dialogs/external-links-dialog'));
export const importDialogs = lazyModule(() => import('./dialogs/import-dialogs'));
export const pivotDialogs = lazyModule(() => import('./dialogs/pivot-dialogs'));
export const pivotGroupDialog = lazyModule(() => import('./dialogs/pivot-group-dialog'));
export const protectDialogs = lazyModule(() => import('./dialogs/protect-dialogs'));
export const seriesDialog = lazyModule(() => import('./dialogs/series-dialog'));
export const sortDialog = lazyModule(() => import('./dialogs/sort-dialog'));
export const userRangesDialogs = lazyModule(() => import('./dialogs/user-ranges-dialogs'));
export const validationDialog = lazyModule(() => import('./dialogs/validation-dialog'));
export const whatIfDialogs = lazyModule(() => import('./dialogs/what-if-dialogs'));

export function preloadDataDialogs() {
  [
    calculatedItemsDialogs,
    choiceDialogs,
    cleanupDialogs,
    dropdownDialog,
    externalLinksDialog,
    importDialogs,
    pivotDialogs,
    pivotGroupDialog,
    protectDialogs,
    seriesDialog,
    sortDialog,
    userRangesDialogs,
    validationDialog,
    whatIfDialogs,
  ].forEach(dialog => dialog.preload());
}
