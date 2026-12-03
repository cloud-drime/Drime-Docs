import {useCallback, useEffect, useState} from 'react';
import clsx from 'clsx';
import {ChevronDownIcon, ExternalLinkIcon, RefreshLineIcon, SwapIcon, ScissorsIcon} from '@drime-docs/icons';
import {message, type MessageDescriptor, Trans} from '../../../../i18n';
import {Button, Checkbox, Dialog, DialogBody, DialogFooter, DialogHeader, Menu, MenuItem, MenuTrigger, useDialogContext} from '../../../../ui';
import {type EngineHandle, useEngine, useEngineValue} from '../../../../engine/engine-context';

export interface ExternalLink {
  id: string;
  source: string;
  path: string;
  fileKey: string;
  status: string | null;
}

interface LinksState {
  links: ExternalLink[];
  updating: boolean;
  auto: boolean;
}

const STATUS: Record<string, MessageDescriptor> = {
  ok: message('Up to date'),
  pending: message('Updating…'),
  error: message('Update failed'),
  missing: message('Choose the source file with "Change source"'),
  unreachable: message('The source file could not be opened'),
};

async function changeLinkSource(engine: EngineHandle, link: ExternalLink): Promise<string | null> {
  const {files} = engine.host;
  if (!files.pick) return null;
  const picked = await files.pick({kind: 'document', title: message('Choose the source workbook'), excludeFileId: engine.fileId});
  const file = picked?.files[0];
  if (!file) return null;
  const fileKey = String(file.id);
  await engine.client.host('cellExternalChange', link.id, {path: file.name, referenceData: {fileKey, instanceId: window.location.origin}});
  return fileKey;
}

export function ExternalLinksDialog() {
  const {close} = useDialogContext();
  const engine = useEngine();
  const [state, setState] = useState<LinksState | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const tick = useEngineValue('cell:external-links', args => (args[0] as {at?: number} | undefined)?.at ?? 0, 0);

  const refresh = useCallback(async () => {
    const next = await engine.client.host<LinksState>('cellExternalLinks');
    setState(next);
    setSelected(current => (next.links.some(link => link.id === current) ? current : next.links[0]?.id ?? null));
  }, [engine]);

  useEffect(() => {
    void refresh();
  }, [refresh, tick]);

  const links = state?.links ?? [];
  const busy = !state || state.updating;
  const current = links.find(link => link.id === selected) ?? null;
  const canPick = !!engine.host.files.pick;

  const update = (ids: string[] | null) => void engine.client.host('cellExternalUpdate', ids);
  const breakLinks = async (ids: string[] | null) => {
    setState(await engine.client.host<LinksState>('cellExternalRemove', ids));
  };
  const change = async () => {
    const fileKey = current ? await changeLinkSource(engine, current) : null;
    if (!fileKey) return;
    const next = await engine.client.host<LinksState>('cellExternalLinks');
    setState(next);
    const moved = next.links.filter(link => link.fileKey === fileKey).map(link => link.id);
    if (moved.length) {
      setSelected(moved[0]);
      update(moved);
    }
  };
  const open = () => {
    if (current?.fileKey) engine.host.navigation.openFile(current.fileKey, {newTab: true, documentType: 'cell'});
  };

  return (
    <Dialog size="w-[640px]">
      <DialogHeader>
        <Trans message="External links" />
      </DialogHeader>
      <DialogBody className="flex min-h-[360px] flex-col gap-12">
        <p className="text-sm text-muted">
          <Trans message="Formulas in this workbook read values from these files. Update them to get the latest values, or break a link to keep only the values." />
        </p>
        <div className="flex flex-wrap items-center gap-6">
          <MenuTrigger onItemSelected={value => update(value === 'all' ? null : current ? [current.id] : [])}>
            <Button variant="outline" size="xs" startIcon={<RefreshLineIcon size="xs" />} endIcon={<ChevronDownIcon size="xs" />} disabled={busy || !links.length}>
              {state?.updating ? <Trans message="Updating…" /> : <Trans message="Update values" />}
            </Button>
            <Menu>
              <MenuItem value="one" disabled={!current}>
                <Trans message="Update the selected link" />
              </MenuItem>
              <MenuItem value="all">
                <Trans message="Update all links" />
              </MenuItem>
            </Menu>
          </MenuTrigger>
          <Button variant="outline" size="xs" startIcon={<SwapIcon size="xs" />} disabled={busy || !current || !canPick} onClick={() => void change()}>
            <Trans message="Change source" />
          </Button>
          <Button variant="outline" size="xs" startIcon={<ExternalLinkIcon size="xs" />} disabled={busy || !current?.fileKey} onClick={open}>
            <Trans message="Open source" />
          </Button>
          <MenuTrigger onItemSelected={value => void breakLinks(value === 'all' ? null : current ? [current.id] : [])}>
            <Button variant="outline" size="xs" startIcon={<ScissorsIcon size="xs" />} endIcon={<ChevronDownIcon size="xs" />} disabled={busy || !links.length}>
              <Trans message="Break link" />
            </Button>
            <Menu>
              <MenuItem value="one" disabled={!current}>
                <Trans message="Break the selected link" />
              </MenuItem>
              <MenuItem value="all">
                <Trans message="Break all links" />
              </MenuItem>
            </Menu>
          </MenuTrigger>
        </div>
        <div className="flex min-h-0 flex-auto flex-col rounded-xl border border-divider p-4">
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-10 px-8 py-6 text-xs text-muted">
            <span>
              <Trans message="Source" />
            </span>
            <span>
              <Trans message="Status" />
            </span>
          </div>
          <div className="docs-scrollbar flex min-h-0 flex-auto flex-col overflow-y-auto">
            {links.length ? (
              links.map(link => (
                <button
                  key={link.id}
                  type="button"
                  title={link.path}
                  className={clsx('grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-10 rounded-lg px-8 py-6 text-left text-sm', link.id === selected ? 'bg-selected' : 'hover:bg-hover')}
                  onClick={() => setSelected(link.id)}
                >
                  <span className="truncate">{link.source}</span>
                  <span className={clsx('truncate', link.status === 'error' || link.status === 'missing' || link.status === 'unreachable' ? 'text-danger' : 'text-muted')}>
                    {link.status && STATUS[link.status] ? <Trans {...STATUS[link.status]} /> : link.status ? link.status : <Trans message="Not updated yet" />}
                  </span>
                </button>
              ))
            ) : (
              <span className="px-8 py-6 text-sm text-muted">{state ? <Trans message="This workbook has no links to other files." /> : null}</span>
            )}
          </div>
        </div>
        <Checkbox
          checked={!!state?.auto}
          disabled={!state}
          onChange={async event => {
            const auto = await engine.client.host<boolean>('cellExternalAuto', event.target.checked);
            setState(current => (current ? {...current, auto} : current));
          }}
        >
          <Trans message="Update automatically" />
        </Checkbox>
      </DialogBody>
      <DialogFooter>
        <Button variant="flat" color="primary" onClick={() => close(true)}>
          <Trans message="Done" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
