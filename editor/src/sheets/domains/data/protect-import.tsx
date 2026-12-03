import {useEffect} from 'react';
import {DocumentIcon, DownloadIcon, GlobeIcon, LinkChainIcon, TwoUsersIcon} from '@drime-docs/icons';
import {message, Trans} from '../../../i18n';
import {ConfirmationDialog, toast} from '../../../ui';
import {cmd, type CommandContext, type MenuNode, type OfficeCommand} from '../../../commands/command';
import {useEditorMode} from '../../../commands/command-context';
import {type EngineHandle, useEngine, useEngineValue} from '../../../engine/engine-context';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {askPassword} from './commands';
import {useCanEditData} from './data-state';
import type {ExternalLink} from './dialogs/external-links-dialog';
import {type ImportSource, pickFile, readSource, TEXT_ACCEPT, XML_ACCEPT} from './import-source';
import {externalLinksDialog, importDialogs, userRangesDialogs} from './lazy-dialogs';

function useWorkbookLocked() {
  return useEngineValue('cell:protection', args => !!(args[0] as {workbook?: boolean} | undefined)?.workbook, false);
}

const useImportState = () => ({enabled: useCanEditData()});

async function importText({engine}: CommandContext) {
  const file = await pickFile(TEXT_ACCEPT);
  if (!file) return;
  const source = await readSource(file);
  const {ImportTextDialog} = await importDialogs();
  await openEngineDialog(engine, ImportTextDialog, {source, fromFile: true});
}

async function importUrl({engine}: CommandContext) {
  const {ImportTextDialog, ImportUrlDialog} = await importDialogs();
  const source = await openEngineDialog<object, ImportSource>(engine, ImportUrlDialog, {});
  if (source) await openEngineDialog(engine, ImportTextDialog, {source, fromFile: false});
}

async function importXml({engine}: CommandContext) {
  const file = await pickFile(XML_ACCEPT);
  if (file) await (await importDialogs()).openXmlImport(engine, file);
}

export const PROTECT_IMPORT_COMMANDS: OfficeCommand[] = [
  {
    id: 'data.user-ranges',
    label: message('Protected ranges…'),
    icon: <TwoUsersIcon size="sm" />,
    upstream: 'WBProtection.onProtectRangeClick',
    useCommandState: () => ({enabled: useEditorMode() !== 'view'}),
    run: async ({engine}) => openEngineDialog(engine, (await userRangesDialogs()).UserRangesDialog, {}),
  },
  {
    id: 'data.external-links',
    label: message('External links…'),
    icon: <LinkChainIcon size="sm" />,
    upstream: 'ExternalLinks.onExternalLinks',
    useCommandState: () => {
      const mode = useEditorMode();
      const locked = useWorkbookLocked();
      return {enabled: mode !== 'view' && !locked};
    },
    run: async ({engine}) => openEngineDialog(engine, (await externalLinksDialog()).ExternalLinksDialog, {}),
  },
  {
    id: 'data.import-text',
    label: message('From a text or CSV file…'),
    icon: <DocumentIcon size="sm" />,
    edits: true,
    upstream: 'DataTab.onDataFromText',
    useCommandState: useImportState,
    run: context => importText(context),
  },
  {
    id: 'data.import-url',
    label: message('From a web address…'),
    icon: <GlobeIcon size="sm" />,
    edits: true,
    upstream: 'DataTab.onDataFromText',
    useCommandState: useImportState,
    run: context => importUrl(context),
  },
  {
    id: 'data.import-xml',
    label: message('From an XML file…'),
    icon: <DocumentIcon size="sm" />,
    edits: true,
    upstream: 'DataTab.onDataFromText',
    useCommandState: () => {
      const editable = useCanEditData();
      const locked = useWorkbookLocked();
      return {enabled: editable && !locked};
    },
    run: context => importXml(context),
  },
];

export const IMPORT_MENU: MenuNode = {
  type: 'submenu',
  id: 'data.import',
  label: message('Import data'),
  icon: <DownloadIcon size="sm" />,
  items: [cmd('data.import-text'), cmd('data.import-url'), cmd('data.import-xml')],
};

async function askRangePassword(engine: EngineHandle) {
  const password = await askPassword(engine, {
    title: message('Unlock range'),
    text: message('This range is protected with a password. Enter it to change the range.'),
    confirm: message('Unlock'),
  });
  await engine.client.host('cellRangePassword', password ?? null);
}

async function answerLinkRequest(engine: EngineHandle) {
  const payload = engine.store.get('cell:external-request')?.[0] as {items?: ExternalLink[]} | undefined;
  const items = payload?.items ?? [];
  const responses = await Promise.all(
    items.map(async item => {
      if (!item.fileKey) return {error: 'missing'};
      try {
        const config = await engine.host.engine.signConfig({fileId: item.fileKey, documentType: 'cell', lang: 'en', mode: 'view', purpose: 'compare'});
        const document = config.document ?? {};
        return {
          url: document.url,
          directUrl: document.directUrl,
          fileType: document.fileType,
          key: document.key,
          token: config.compareToken ?? config.token,
          path: item.path,
          referenceData: {fileKey: item.fileKey, instanceId: window.location.origin},
        };
      } catch {
        return {error: 'unreachable'};
      }
    }),
  );
  await engine.client.host('cellExternalAnswer', responses);
}

const warned = new WeakSet<object>();

async function warnLinksOnOpen(engine: EngineHandle) {
  const payload = engine.store.get('cell:external-open')?.[0] as {auto?: boolean} | undefined;
  if (!payload || warned.has(payload)) return;
  warned.add(payload);
  const auto = !!payload.auto;
  const update = await openEngineDialog(engine, ConfirmationDialog, {
    title: <Trans message="Links to other files" />,
    body: auto ? (
      <Trans message="This workbook updates its links to other files automatically. These files could be unsafe. Continue only if you trust them." />
    ) : (
      <Trans message="This workbook links to other files that could be unsafe. If you trust them, update the links to get the latest values." />
    ),
    confirm: auto ? <Trans message="Continue" /> : <Trans message="Update" />,
    cancel: auto ? <Trans message="Turn off automatic updates" /> : <Trans message="Don't update" />,
  });
  if (update) await engine.client.host('cellExternalUpdate', null);
  if (auto) await engine.client.host('cellExternalAuto', !!update, true);
}

export function ProtectImportRuntime() {
  const engine = useEngine();

  useEffect(() => {
    const offPassword = engine.store.subscribe('cell:range-password', () => void askRangePassword(engine));
    const offRequest = engine.store.subscribe('cell:external-request', () => void answerLinkRequest(engine));
    const offOpen = engine.store.subscribe('cell:external-open', () => void warnLinksOnOpen(engine));
    const offAdded = engine.store.subscribe('cell:external-added', () => toast.info(message('A link to another file was added. Update it from Data > External links.')));
    void warnLinksOnOpen(engine);
    return () => {
      offPassword();
      offRequest();
      offOpen();
      offAdded();
    };
  }, [engine]);

  return null;
}
