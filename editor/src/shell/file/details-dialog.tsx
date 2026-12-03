import {ReactNode, useCallback, useEffect, useState} from 'react';
import {FormattedBytes, FormattedDate, message, type MessageDescriptor, Trans, useTrans} from '../../i18n';
import {Button, Checkbox, Dialog, DialogBody, DialogFooter, DialogHeader, IconButton, Option, type PrimitiveValue, Select, TextField, useDialogContext} from '../../ui';
import {CloseIcon, PlusIcon} from '@drime-docs/icons';
import type {DocsFileDetails} from '../../host';
import {useEditorMode} from '../../commands/command-context';
import {useEngine, useEngineValue} from '../../engine/engine-context';

interface CoreInfo {
  title: string;
  subject: string;
  keywords: string;
  description: string;
  creator: string;
  lastModifiedBy: string;
  created: string | null;
  modified: string | null;
}

interface CustomProperty {
  name: string;
  kind: 'text' | 'number' | 'date' | 'boolean';
  value: string | number | boolean | null;
}

interface DocInfo {
  core: CoreInfo | null;
  application: string;
  custom: CustomProperty[];
}

export function SectionTitle({children}: {children: ReactNode}) {
  return <h3 className="mb-6 mt-20 text-xs font-semibold uppercase text-muted first:mt-0">{children}</h3>;
}

interface FileDetailsDialogProps {
  title: MessageDescriptor;
  statistics?: ReactNode;
}

export function FileDetailsDialog({title, statistics}: FileDetailsDialogProps) {
  const {close} = useDialogContext();
  const engine = useEngine();
  const mode = useEditorMode();
  const canEdit = mode !== 'view';
  const locked = useEngineValue('asc_onLockCore', args => !!args[0], false);
  const disabled = !canEdit || locked;
  const [info, setInfo] = useState<DocInfo | null>(null);
  const [details, setDetails] = useState<DocsFileDetails | null>(null);

  const reload = useCallback(() => {
    void engine.client.host<DocInfo>('fileDocInfo').then(setInfo);
  }, [engine]);

  useEffect(() => {
    reload();
    engine.host.files.details(engine.fileId).then(setDetails, () => {});
  }, [engine, reload]);

  const commit = (field: keyof CoreInfo, value: string) => {
    void engine.client.host('fileSetCoreProps', {[field]: value});
  };

  const core = info?.core;

  return (
    <Dialog size="lg">
      <DialogHeader>
        <Trans {...title} />
      </DialogHeader>
      <DialogBody>
        {statistics}

        <SectionTitle>
          <Trans message="File" />
        </SectionTitle>
        <dl className="grid grid-cols-[150px_1fr] gap-y-6 text-sm">
          <Row label={<Trans message="Name" />}>{details?.name}</Row>
          <Row label={<Trans message="Location" />}>{details?.location}</Row>
          <Row label={<Trans message="Owner" />}>{details?.ownerName}</Row>
          <Row label={<Trans message="Size" />}>{details ? <FormattedBytes bytes={details.size} /> : null}</Row>
          <Row label={<Trans message="Uploaded" />}>{details?.createdAt ? <FormattedDate date={details.createdAt} preset="numericDateTime" /> : null}</Row>
          <Row label={<Trans message="Last saved" />}>{details?.updatedAt ? <FormattedDate date={details.updatedAt} preset="numericDateTime" /> : null}</Row>
          <Row label={<Trans message="Created with" />}>{info?.application || null}</Row>
          <Row label={<Trans message="Document created" />}>{core?.created ? <FormattedDate date={core.created} preset="numericDateTime" /> : null}</Row>
          <Row label={<Trans message="Document modified" />}>{core?.modified ? <FormattedDate date={core.modified} preset="numericDateTime" /> : null}</Row>
          <Row label={<Trans message="Last modified by" />}>{core?.lastModifiedBy || null}</Row>
        </dl>

        <SectionTitle>
          <Trans message="Properties" />
        </SectionTitle>
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2" key={core ? 'ready' : 'empty'}>
          <EditableField label={<Trans message="Title" />} value={core?.title} disabled={disabled} onCommit={value => commit('title', value)} />
          <EditableField label={<Trans message="Subject" />} value={core?.subject} disabled={disabled} onCommit={value => commit('subject', value)} />
          <EditableField label={<Trans message="Tags" />} value={core?.keywords} disabled={disabled} onCommit={value => commit('keywords', value)} />
          <EditableField label={<Trans message="Authors, separated by commas" />} value={core?.creator?.split(/\s*[,;]\s*/).join(', ')} disabled={disabled} onCommit={value => commit('creator', value.split(/\s*[,;]\s*/).filter(Boolean).join(';'))} />
          <div className="sm:col-span-2">
            <EditableField label={<Trans message="Comment" />} value={core?.description} disabled={disabled} onCommit={value => commit('description', value)} />
          </div>
        </div>

        <SectionTitle>
          <Trans message="Custom properties" />
        </SectionTitle>
        <CustomProperties properties={info?.custom ?? []} disabled={disabled} onChanged={reload} />
      </DialogBody>
      <DialogFooter>
        <Button variant="flat" color="primary" onClick={() => close()}>
          <Trans message="Done" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

export function Stat({label, value, counting}: {label: ReactNode; value?: number; counting: boolean}) {
  return (
    <div className="flex items-baseline justify-between gap-8 py-2">
      <span className="text-muted">{label}</span>
      <span className="tabular-nums text-main">{value ?? (counting ? '…' : '0')}</span>
    </div>
  );
}

function Row({label, children}: {label: ReactNode; children: ReactNode}) {
  if (children === null || children === undefined || children === '') return null;
  return (
    <>
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 break-words text-main">{children}</dd>
    </>
  );
}

function EditableField({label, value, disabled, onCommit}: {label: ReactNode; value?: string; disabled: boolean; onCommit: (value: string) => void}) {
  const [draft, setDraft] = useState(value ?? '');
  useEffect(() => setDraft(value ?? ''), [value]);
  return (
    <TextField
      label={label}
      value={draft}
      disabled={disabled}
      onChange={event => setDraft(event.target.value)}
      onBlur={() => {
        if (draft !== (value ?? '')) onCommit(draft);
      }}
    />
  );
}

function CustomProperties({properties, disabled, onChanged}: {properties: CustomProperty[]; disabled: boolean; onChanged: () => void}) {
  const engine = useEngine();
  const {trans} = useTrans();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<CustomProperty['kind']>('text');
  const [value, setValue] = useState('');
  const [flag, setFlag] = useState(true);

  const add = async () => {
    const stored = kind === 'boolean' ? flag : value;
    await engine.client.host('fileAddCustomProperty', name.trim(), kind, stored);
    setName('');
    setValue('');
    onChanged();
  };

  const remove = async (index: number) => {
    await engine.client.call('asc_removeCustomProperty', index);
    onChanged();
  };

  const ready = !!name.trim() && !properties.some(property => property.name === name.trim()) && (kind === 'boolean' || !!value);

  return (
    <div className="flex flex-col gap-6">
      {properties.map((property, index) => (
        <div key={property.name} className="flex items-center gap-10 text-sm">
          <span className="w-[150px] flex-shrink-0 truncate text-muted">{property.name}</span>
          <span className="min-w-0 flex-auto truncate text-main">
            {property.kind === 'boolean' ? (property.value ? <Trans message="Yes" /> : <Trans message="No" />) : property.kind === 'date' && property.value ? <FormattedDate date={String(property.value)} /> : String(property.value)}
          </span>
          {!disabled && (
            <IconButton size="xs" aria-label={trans(message('Delete'))} onClick={() => void remove(index)}>
              <CloseIcon size="sm" />
            </IconButton>
          )}
        </div>
      ))}
      {!disabled && (
        <div className="mt-6 flex flex-wrap items-end gap-8">
          <TextField className="min-w-[140px] flex-1" label={<Trans message="Name" />} value={name} onChange={event => setName(event.target.value)} />
          <Select className="w-[130px]" label={<Trans message="Type" />} selectedValue={kind} onSelectionChange={(next: PrimitiveValue) => setKind(next as CustomProperty['kind'])}>
            <Option value="text">
              <Trans message="Text" />
            </Option>
            <Option value="number">
              <Trans message="Number" />
            </Option>
            <Option value="date">
              <Trans message="Date" />
            </Option>
            <Option value="boolean">
              <Trans message="Yes or no" />
            </Option>
          </Select>
          {kind === 'boolean' ? (
            <Checkbox className="pb-10" checked={flag} onChange={event => setFlag(event.target.checked)}>
              <Trans message="Yes" />
            </Checkbox>
          ) : (
            <TextField className="min-w-[140px] flex-1" type={kind === 'date' ? 'date' : kind === 'number' ? 'number' : 'text'} label={<Trans message="Value" />} value={value} onChange={event => setValue(event.target.value)} />
          )}
          <IconButton size="sm" disabled={!ready} aria-label={trans(message('Add'))} onClick={() => void add()}>
            <PlusIcon size="sm" />
          </IconButton>
        </div>
      )}
    </div>
  );
}
