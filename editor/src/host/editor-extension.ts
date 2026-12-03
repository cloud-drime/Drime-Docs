import type {ComponentType} from 'react';
import type {MenuNode, OfficeCommand} from '../commands/command';
import type {DocsFile, EngineDocumentType} from './docs-host';

export interface EditorRuntimeProps {
  app: EngineDocumentType;
  file: DocsFile | null;
}

export interface EditorMenuEntry {
  menu: string;
  node: MenuNode;
  at: 'start' | 'end';
}

export interface EditorContribution {
  commands?: OfficeCommand[];
  panels?: Record<string, ComponentType>;
  menus?: EditorMenuEntry[];
  preload?(): void;
  Runtime?: ComponentType<EditorRuntimeProps>;
  HeaderAction?: ComponentType;
  SelectionAction?: ComponentType;
  useContextNodes?(): MenuNode[];
  useBusy?(): boolean;
}

export type EditorExtension = Partial<Record<EngineDocumentType, EditorContribution>>;
