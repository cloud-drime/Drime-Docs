import {type ComponentType, type ReactNode, useCallback, useEffect, useMemo, useState} from 'react';
import clsx from 'clsx';
import {type MessageDescriptor, message, Trans, useLocale} from '../i18n';
import {type DocsFile, type DocsId, type EngineDocumentType, useLatestHost} from '../host';
import {ENGINE_ACCESS_LOST, EngineFrame, type EnginePermissions, type EngineStatus} from '../engine/engine-frame';
import {prefetchEngineSession} from '../engine/engine-session';
import {useEngine} from '../engine/engine-context';
import type {EngineSubscription} from '../engine/engine-subscriptions';
import {CommandProvider, useCommandRunner} from '../commands/command-context';
import type {OfficeCommand} from '../commands/command';
import {OfficeHeader} from './office-header';
import {PanelLayout, usePanels} from './panels/panel-host';
import {SaveIndicator} from './save-indicator';
import {useDocsSaveStatus} from './save-status';
import {OpenState} from './open-state';
import {whenIdle} from './deferred';
import {useEditorDialogs} from './editor-dialogs';
import {EngineGlyphs} from './engine-glyphs';
import {ExtensionHeaderActions, ExtensionRuntimes, ExtensionScopeProvider, useContributions, withExtensionCommands, withExtensionPanels} from './editor-extensions';
import './office-shell.css';

interface EditorDomain {
  commands: OfficeCommand[];
  subscriptions: EngineSubscription[];
  panels?: Record<string, ComponentType>;
  preload?(): void;
}

export interface OfficeEditorProps {
  fileId: DocsId;
  className?: string;
}

export interface OfficeChromeProps {
  product: EngineDocumentType;
  file: DocsFile | null;
  frame: ReactNode;
  status: EngineStatus;
  permissions: EnginePermissions | null;
  className?: string;
  onRenamed: (name: string) => void;
  commands: OfficeCommand[];
  panels: Record<string, ComponentType>;
}

interface OfficeEditorDefinition {
  documentType: EngineDocumentType;
  domains: EditorDomain[];
  commands?: OfficeCommand[];
  notFound: MessageDescriptor;
  loadingClassName: string;
  Chrome: ComponentType<OfficeChromeProps>;
}

export function createOfficeEditor({documentType, domains, commands: extraCommands = [], notFound, loadingClassName, Chrome}: OfficeEditorDefinition) {
  const commands = [...extraCommands, ...domains.flatMap(domain => domain.commands)];
  const panels: Record<string, ComponentType> = Object.assign({}, ...domains.map(domain => domain.panels ?? {}));
  const subscriptions = domains.flatMap(domain => domain.subscriptions);

  function OfficeEngine({fileId, file, lang, className, onRenamed}: {fileId: DocsId; file: DocsFile | null; lang: string; className?: string; onRenamed: (name: string) => void}) {
    const latestHost = useLatestHost();
    const [status, setStatus] = useState<EngineStatus>('loading');
    const [permissions, setPermissions] = useState<EnginePermissions | null>(null);
    const [accessLost, setAccessLost] = useState(false);

    useEffect(() => {
      if (file) document.title = file.name;
    }, [file]);

    useEffect(() => {
      if (status !== 'ready') return;
      return whenIdle(() => {
        domains.forEach(domain => domain.preload?.());
        const host = latestHost();
        host.extensions?.forEach(extension => extension[documentType]?.preload?.());
        host.ui?.preload?.();
      });
    }, [status, latestHost]);

    return (
      <EngineFrame
        fileId={fileId}
        documentType={documentType}
        lang={lang}
        subscriptions={subscriptions}
        onStatus={(next, detail) => {
          setStatus(next);
          setAccessLost(next === 'failed' && detail === ENGINE_ACCESS_LOST);
          if (next === 'failed' && detail !== ENGINE_ACCESS_LOST) console.error(`Engine failed (${documentType})`, detail);
        }}
        onPermissions={setPermissions}
        loading={<OpenState className={loadingClassName} />}
      >
        {frame =>
          accessLost ? (
            <div className="flex h-screen flex-col items-center justify-center gap-8 px-24 text-center" data-office-access-lost>
              <div className="text-base font-semibold text-main">
                <Trans {...ACCESS_LOST_TITLE} />
              </div>
              <div className="max-w-[420px] text-sm text-muted">
                <Trans {...ACCESS_LOST_TEXT} />
              </div>
            </div>
          ) : (
            <Chrome
              product={documentType}
              file={file}
              frame={frame}
              status={status}
              permissions={permissions}
              className={className}
              onRenamed={onRenamed}
              commands={commands}
              panels={panels}
            />
          )
        }
      </EngineFrame>
    );
  }

  return function OfficeEditor({fileId, className}: OfficeEditorProps) {
    const latestHost = useLatestHost();
    const [file, setFile] = useState<DocsFile | null>(null);
    const [failed, setFailed] = useState(false);
    const lang = useLocale() || 'en';

    useEffect(() => {
      let cancelled = false;
      const host = latestHost();
      prefetchEngineSession(host, {fileId, documentType, lang});
      host.files.get(fileId).then(
        found => !cancelled && setFile(found),
        () => !cancelled && setFailed(true),
      );
      return () => {
        cancelled = true;
      };
    }, [latestHost, fileId, lang]);

    const onRenamed = useCallback((name: string) => setFile(current => current && {...current, name}), []);

    if (failed) {
      return (
        <div className="flex h-screen items-center justify-center text-muted">
          <Trans {...notFound} />
        </div>
      );
    }

    return <OfficeEngine fileId={fileId} file={file} lang={lang} className={className} onRenamed={onRenamed} />;
  };
}

const ACCESS_LOST_TITLE = message('You do not have access to this document');
const ACCESS_LOST_TEXT = message('Its owner may have changed who can open it. Ask them for access.');

function EditorSaveIndicator({ready}: {ready: boolean}) {
  const status = useDocsSaveStatus();
  const run = useCommandRunner();
  return <SaveIndicator status={ready ? status : 'idle'} onRetry={() => run('file.save')} />;
}

const NO_PANELS: readonly string[] = [];

function useNoSwipeNavigation() {
  useEffect(() => {
    const roots = [document.documentElement, document.body];
    const before = roots.map(root => root.style.overscrollBehaviorX);
    roots.forEach(root => (root.style.overscrollBehaviorX = 'none'));
    return () => roots.forEach((root, index) => (root.style.overscrollBehaviorX = before[index]));
  }, []);
}

interface OfficeLayoutProps extends Omit<OfficeChromeProps, 'frame'> {
  menubar: ReactNode;
  toolbar: ReactNode;
  toolbarEnd: ReactNode;
  actions: ReactNode;
  hiddenPanels?: readonly string[];
  overlays?: ReactNode;
  attributes?: Record<`data-${string}`, boolean>;
  children: ReactNode;
}

export function OfficeLayout({
  product,
  file,
  status,
  permissions,
  className,
  onRenamed,
  commands,
  panels,
  menubar,
  toolbar,
  toolbarEnd,
  actions,
  hiddenPanels = NO_PANELS,
  overlays,
  attributes,
  children,
}: OfficeLayoutProps) {
  const engine = useEngine();
  const {panels: open, toggle, close} = usePanels();
  const contributions = useContributions(product);
  const allCommands = useMemo(() => withExtensionCommands(commands, contributions), [commands, contributions]);
  const registry = useMemo(() => withExtensionPanels(panels, contributions), [panels, contributions]);
  useEditorDialogs(engine);
  useNoSwipeNavigation();

  const openSurface = useCallback(
    (surface: string) => {
      if (surface.startsWith('panel:')) toggle(surface.slice(6));
    },
    [toggle],
  );

  useEffect(() => {
    engine.store.set('docs:mode', permissions?.canEdit ? 'edit' : 'view');
  }, [engine, permissions]);

  useEffect(() => hiddenPanels.forEach(close), [hiddenPanels, close]);

  return (
    <ExtensionScopeProvider app={product} file={file} contributions={contributions}>
      <CommandProvider commands={allCommands} open={openSurface}>
        <div {...attributes} className={clsx('office-shell fixed inset-0 flex flex-col gap-8 overflow-hidden bg-alt p-8 text-main max-lg:gap-0 max-lg:bg-paper max-lg:p-0', className)}>
          <OfficeHeader
            product={product}
            file={file}
            status={<EditorSaveIndicator ready={status === 'ready'} />}
            onRenamed={onRenamed}
            menubar={menubar}
            toolbar={toolbar}
            toolbarEnd={toolbarEnd}
            actions={
              <>
                {actions}
                <ExtensionHeaderActions />
              </>
            }
          />
          <PanelLayout panels={open} registry={registry} onClose={close}>
            {children}
          </PanelLayout>
        </div>
        <EngineGlyphs ready={status === 'ready'} />
        {overlays}
        <ExtensionRuntimes />
      </CommandProvider>
    </ExtensionScopeProvider>
  );
}
