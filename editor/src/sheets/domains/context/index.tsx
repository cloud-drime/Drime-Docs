import type {SheetsDomain} from '../domain';
import {CellContextMenu, SheetsContextMenu} from './context-menu';

export const contextDomain: SheetsDomain = {
  commands: [],
  subscriptions: [],
  runtime: SheetsContextMenu,
  preload: CellContextMenu.preload,
};
