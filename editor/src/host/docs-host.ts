import type {ReactNode} from 'react';
import type {MessageDescriptor, Translate} from '../i18n';
import type {AvatarPaintRule, HostTooltip, ToastSink} from '../ui';
import type {EditorExtension} from './editor-extension';

export type DocsId = string | number;

export interface DocsUser {
  id: DocsId;
  name: string;
  email?: string | null;
  avatarUrl?: string | null;
}

export interface DocsFile {
  id: DocsId;
  name: string;
  extension?: string;
  mimeType?: string;
  size?: number;
  folderId?: DocsId | null;
  createdAt?: string;
  updatedAt?: string;
  canEdit?: boolean;
}

export interface DocsFileDetails extends DocsFile {
  ownerName?: string | null;
  location: string | null;
}

export type EngineDocumentType = 'word' | 'cell' | 'slide';

export interface EngineConfigRequest {
  fileId: DocsId;
  documentType: EngineDocumentType;
  lang: string;
  mode: 'edit' | 'view';
  purpose?: 'open' | 'compare';
}

export type EngineConfig = Record<string, any>;

export interface DocsVersion {
  id: DocsId;
  savedAt: string;
  size?: number;
  authorName?: string | null;
}

export interface DocsVersionList {
  current: DocsVersion | null;
  versions: DocsVersion[];
}

export interface FilePickRequest {
  kind: 'image' | 'document';
  multiple?: boolean;
  title?: MessageDescriptor;
  confirmLabel?: MessageDescriptor;
  excludeFileId?: DocsId;
  maxBytes?: number;
}

export interface PickedFiles {
  files: DocsFile[];
  urls: string[];
  token?: string;
}

export const STORAGE_VIDEO_PROVIDER = 'storage';

export type VideoProviderId = string;

export interface VideoProvider {
  id: VideoProviderId;
  name: string;
  example?: string;
  icon?: ReactNode;
  patterns?: string[];
}

export interface DocsVideo {
  provider: VideoProviderId;
  url: string;
  embed?: string;
  title: string;
  ratio: number;
  poster: string;
  images: {url: string}[];
  token?: string;
}

export interface DocsVideoPlayerProps {
  url: string;
  title?: string;
  onClose(): void;
}

export interface DocsLinkPreview {
  url: string;
  title: string;
  description: string;
  siteName: string;
  favicon: string;
  image: string;
}

export interface DocsHttpError {
  status?: number;
}

export type ThemeMode = 'light' | 'dark' | 'system';

export interface DocsDiagnostic {
  kind: 'boot' | 'engine' | 'save';
  documentType: EngineDocumentType;
  mode: 'edit' | 'view';
  stage?: 'sign' | 'frame' | 'boot' | 'watchdog' | 'access';
  detail?: string;
  error?: unknown;
}

export interface DocsBrand {
  name: string;
  storageName: string;
}

export interface DocsModification {
  year: string;
  what: string;
  where: string;
}

export interface DocsLegal {
  sourceUrl?: string;
  modifications?: DocsModification[];
}

export interface DocsHost {
  brand?: DocsBrand;
  user: DocsUser | null;
  locale: string;
  translate?: Translate;
  isDarkMode: boolean;
  themeMode?: ThemeMode;
  setThemeMode?(mode: ThemeMode): void;
  helpUrl?: string;
  legal?: DocsLegal;
  toast?: ToastSink;
  diagnostics?: {report(diagnostic: DocsDiagnostic): void};
  preferences?: {
    get(key: string): Promise<unknown>;
    set(key: string, value: unknown): Promise<void>;
  };

  engine: {
    url: string;
    signConfig(request: EngineConfigRequest): Promise<EngineConfig>;
    adoptPalette?(fileId: DocsId, adopted: boolean): Promise<void>;
  };

  files: {
    get(id: DocsId): Promise<DocsFile>;
    details(id: DocsId): Promise<DocsFileDetails>;
    rename(id: DocsId, name: string): Promise<DocsFile>;
    saveCopy(source: DocsFile, file: File): Promise<DocsFile>;
    create(nextTo: DocsFile, name: string, documentType?: EngineDocumentType): Promise<DocsFile>;
    pick?(request: FilePickRequest): Promise<PickedFiles | null>;
    finishExport?(file: Blob, extension: string): Promise<Blob>;
    blankStyles?(documentType: EngineDocumentType): Promise<string | null>;
  };

  videos?: {
    providers: VideoProvider[];
    detect(url: string): VideoProviderId | null;
    player(url: string): {embed?: string; ratio: number} | null;
    resolve(url: string): Promise<DocsVideo>;
    pick?(): Promise<DocsVideo | null>;
    renderPlayer?(props: DocsVideoPlayerProps): ReactNode;
  };

  links?: {
    preview(url: string, fileId: DocsId): Promise<DocsLinkPreview | null>;
  };

  users: {
    find(ids: DocsId[]): Promise<DocsUser[]>;
    mentionable(fileId: DocsId): Promise<DocsUser[]>;
  };

  versions?: {
    list(fileId: DocsId): Promise<DocsVersionList>;
    restore(fileId: DocsId, versionId: DocsId): Promise<void>;
    remove(versionId: DocsId): Promise<void>;
    download(versionId: DocsId): void;
  };

  navigation: {
    openFolder(file: DocsFile): void;
    openFile(id: DocsId, options?: {newTab?: boolean; documentType?: EngineDocumentType}): void;
    openHome?(): void;
  };

  extensions?: EditorExtension[];

  ui?: {
    Tooltip?: HostTooltip;
    avatarPaint?: AvatarPaintRule;
    openShareDialog?(file: DocsFile): Promise<{renamedTo?: string} | void> | void;
    openMoveDialog?(file: DocsFile, mode: 'move' | 'copy'): Promise<unknown> | void;
    openTemplateGallery?(type: EngineDocumentType): void;
    renderUserMenu?(): ReactNode;
    renderLoader?(size: 'sm' | 'md' | 'lg'): ReactNode;
    renderLogo?(): ReactNode;
    headerArtwork?: Partial<Record<EngineDocumentType, string>>;
    favicons?: Partial<Record<EngineDocumentType, string>>;
    emptyCommentsArtwork?: string;
    preload?(): void;
  };
}
