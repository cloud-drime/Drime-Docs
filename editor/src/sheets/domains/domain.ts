import type {ComponentType} from 'react';
import type {MenuNode, OfficeCommand} from '../../commands/command';
import type {EngineSubscription} from '../../engine/engine-subscriptions';

export type SheetsMenuId = 'file' | 'edit' | 'insert' | 'format' | 'data' | 'view' | 'help' | 'tab';

export interface SheetsDomain {
  commands: OfficeCommand[];
  subscriptions: EngineSubscription[];
  panels?: Record<string, ComponentType>;
  menus?: Partial<Record<SheetsMenuId, MenuNode[]>>;
  tools?: Record<string, ComponentType>;
  runtime?: ComponentType;
  preload?(): void;
}
