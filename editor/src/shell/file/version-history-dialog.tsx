import {useCallback, useEffect, useState} from 'react';
import {DeleteIcon, DownloadIcon, SwapIcon} from '@drime-docs/icons';
import {FormattedBytes, FormattedDate, message, Trans, useTrans} from '../../i18n';
import {Button, ConfirmationDialog, Dialog, DialogBody, DialogFooter, DialogHeader, IconButton, Skeleton, toast, Tooltip, useDialogContext} from '../../ui';
import type {DocsId, DocsVersion, DocsVersionList} from '../../host';
import {openEngineDialog} from '../engine-dialog';
import {type EngineHandle, useEngine} from '../../engine/engine-context';
import {fileSession} from './engine-io';

interface Props {
  fileId: DocsId;
  canRestore: boolean;
}

const byDate = (a: DocsVersion, b: DocsVersion) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime();

export function VersionHistoryDialog({fileId, canRestore}: Props) {
  const {close} = useDialogContext();
  const {trans} = useTrans();
  const engine = useEngine();
  const [data, setData] = useState<DocsVersionList | null>(null);
  const [restoring, setRestoring] = useState<DocsId | null>(null);
  const isLoading = data === null;
  const versions = data ? [...data.versions].sort(byDate) : [];

  const load = useCallback(() => {
    engine.host.versions?.list(fileId).then(setData, () => setData({current: null, versions: []}));
  }, [engine, fileId]);

  useEffect(load, [load]);

  const remove = async (id: DocsId) => {
    try {
      await engine.host.versions?.remove(id);
      toast(message('Version deleted'));
      load();
    } catch {
      toast.danger(message('Could not delete this version'));
    }
  };

  const restore = async (version: DocsVersion) => {
    setRestoring(version.id);
    try {
      if (await restoreVersion(engine, fileId, version)) {
        close();
        window.location.reload();
      }
    } catch {
      toast.danger(message('Could not restore this version'));
    } finally {
      setRestoring(null);
    }
  };

  return (
    <Dialog size="lg">
      <DialogHeader>
        <Trans message="Version history" />
      </DialogHeader>
      <DialogBody className="!px-12 !pb-0">
        {isLoading ? (
          <div className="flex flex-col gap-6 px-12 py-8">
            {Array.from({length: 3}).map((_, index) => (
              <Skeleton key={index} variant="rect" size="h-56 w-full" radius="rounded-xl" />
            ))}
          </div>
        ) : !versions.length ? (
          <p className="px-12 py-40 text-center text-sm text-muted">
            <Trans message="No earlier versions yet. A version is kept each time the document is saved." />
          </p>
        ) : (
          <ul className="docs-scrollbar max-h-[min(460px,60vh)] overflow-y-auto pb-8">
            {data?.current && (
              <li className="flex items-center gap-10 rounded-xl px-12 py-8">
                <span className="min-w-0 flex-auto">
                  <span className="block text-sm font-medium text-main">
                    <Trans message="Current version" />
                  </span>
                  <span className="block text-xs text-muted">
                    <FormattedDate date={data.current.savedAt} preset="numericDateTime" />
                    {' · '}
                    <FormattedBytes bytes={data.current.size} />
                  </span>
                </span>
              </li>
            )}
            {versions.map(version => (
              <li key={version.id} className="group flex items-center gap-10 rounded-xl px-12 py-8 hover:bg-hover">
                <span className="min-w-0 flex-auto">
                  <span className="block text-sm text-main">
                    <FormattedDate date={version.savedAt} preset="numericDateTime" />
                  </span>
                  <span className="block truncate text-xs text-muted">
                    <FormattedBytes bytes={version.size} />
                    {version.authorName ? ` · ${version.authorName}` : ''}
                  </span>
                </span>
                <Tooltip label={<Trans message="Download" />}>
                  <IconButton size="xs" aria-label={trans(message('Download'))} onClick={() => engine.host.versions?.download(version.id)}>
                    <DownloadIcon size={18} />
                  </IconButton>
                </Tooltip>
                {canRestore && (
                  <>
                    <Tooltip label={<Trans message="Restore this version" />}>
                      <IconButton size="xs" aria-label={trans(message('Restore'))} disabled={restoring !== null} onClick={() => void restore(version)}>
                        <SwapIcon size={18} />
                      </IconButton>
                    </Tooltip>
                    <Tooltip label={<Trans message="Delete" />}>
                      <IconButton size="xs" aria-label={trans(message('Delete'))} disabled={restoring !== null} onClick={() => void remove(version.id)}>
                        <DeleteIcon size={18} />
                      </IconButton>
                    </Tooltip>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </DialogBody>
      <DialogFooter>
        <Button variant="flat" color="primary" onClick={() => close()}>
          <Trans message="Done" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

const SAVE_CALLBACK_WAIT_MS = 45000;

const stampOf = async (engine: EngineHandle, fileId: DocsId) => (await engine.host.files.get(fileId)).updatedAt;

async function restoreVersion(engine: EngineHandle, fileId: DocsId, version: DocsVersion): Promise<boolean> {
  const before = await fileSession(engine);
  if (before.editors > 1) {
    toast.danger(message('Other people are editing this document. Ask them to leave it before restoring a version.'));
    return false;
  }
  const confirmed = await openEngineDialog(engine, ConfirmationDialog, {
    title: <Trans message="Restore this version?" />,
    body: <Trans message="The document will be replaced by this version and reopened. The content you have now is kept in the version history." />,
    confirm: <Trans message="Restore" />,
  });
  if (!confirmed) return false;

  const stamp = await stampOf(engine, fileId);

  if (before.modified) {
    await engine.client.host('fileSave', false);
    const deadline = Date.now() + 20000;
    while (Date.now() < deadline && (await fileSession(engine)).modified) {
      await new Promise(resolve => setTimeout(resolve, 250));
    }
  }
  await engine.client.host('fileDisconnect');

  if (before.everModified) {
    const deadline = Date.now() + SAVE_CALLBACK_WAIT_MS;
    while (Date.now() < deadline) {
      if ((await stampOf(engine, fileId)) !== stamp) break;
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }

  await engine.host.versions?.restore(fileId, version.id);
  toast(message('Version restored'));
  return true;
}
