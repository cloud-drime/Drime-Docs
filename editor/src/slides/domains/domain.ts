import type {ComponentType} from 'react';
import type {MenuNode, OfficeCommand} from '../../commands/command';
import type {EngineSubscription} from '../../engine/engine-subscriptions';

export type SlidesMenuId = 'file' | 'edit' | 'view' | 'insert' | 'format' | 'slide' | 'arrange' | 'tools' | 'help' | 'thumbnail' | 'canvas' | 'object';

export interface SlidesDomain {
  commands: OfficeCommand[];
  subscriptions: EngineSubscription[];
  panels?: Record<string, ComponentType>;
  menus?: Partial<Record<SlidesMenuId, MenuNode[]>>;
  tools?: Record<string, ComponentType>;
  runtime?: ComponentType;
  preload?(): void;
}
