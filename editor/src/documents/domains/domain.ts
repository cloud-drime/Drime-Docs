import type {ComponentType} from 'react';
import type {MenuNode, OfficeCommand} from '../../commands/command';
import type {EngineSubscription} from '../../engine/engine-subscriptions';

export type DocsMenuId = 'file' | 'edit' | 'view' | 'insert' | 'format' | 'review' | 'tools' | 'extensions' | 'help';

export interface DocsDomain {
  commands: OfficeCommand[];
  subscriptions: EngineSubscription[];
  panels?: Record<string, ComponentType>;
  menus?: Partial<Record<DocsMenuId, MenuNode[]>>;
  preload?(): void;
}
