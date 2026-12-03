import {type ReactNode, useEffect, useRef, useState} from 'react';
import {DocumentIcon} from '@drime-docs/icons';
import {message, type MessageDescriptor, Trans, useTrans} from '../../../../i18n';
import {Button, Checkbox, Dialog, DialogBody, DialogFooter, DialogHeader, Option, type PrimitiveValue, Radio, RadioGroup, Select, Spinner, TextField, toast, useDialogContext} from '../../../../ui';
import {type EngineHandle, useEngine} from '../../../../engine/engine-context';
import {openEngineDialog} from '../../../../shell/engine-dialog';
import {decode, decodeXml, detectEncoding, ENCODINGS, flattenXml} from '../import-files';
import {type ImportSource, pickFile, readSource, TEXT_ACCEPT} from '../import-source';

interface LoadResult {
  delimiter: number;
  delimiterChar: string;
  decimal: string;
  group: string;
  destination: string;
}

interface Preview {
  rows: string[][];
}

const OTHER = -1;

const DELIMITERS: [number, MessageDescriptor][] = [
  [4, message('Comma')],
  [2, message('Semicolon')],
  [3, message('Colon')],
  [1, message('Tab')],
  [5, message('Space')],
];

function PreviewTable({rows}: {rows: string[][]}) {
  return (
    <div className="docs-scrollbar max-h-[220px] min-h-[120px] overflow-auto rounded-xl border border-divider">
      <table className="w-full border-collapse text-xs">
        <tbody>
          {rows.map((cells, row) => (
            <tr key={row} className="border-b border-divider last:border-b-0">
              {cells.map((cell, column) => (
                <td key={column} className="max-w-[160px] truncate border-r border-divider px-8 py-4 last:border-r-0">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SourceRow({name, children}: {name: string; children?: ReactNode}) {
  return (
    <div className="flex min-w-0 items-center gap-8 rounded-xl border border-divider px-12 py-8">
      <DocumentIcon size="sm" className="flex-shrink-0 text-muted" />
      <span className="min-w-0 flex-auto truncate text-sm">{name}</span>
      {children}
    </div>
  );
}

export function ImportTextDialog({source: initial, fromFile}: {source: ImportSource; fromFile: boolean}) {
  const {close} = useDialogContext();
  const engine = useEngine();
  const {trans} = useTrans();
  const [source, setSource] = useState(initial);
  const [encoding, setEncoding] = useState(() => detectEncoding(initial.bytes));
  const [loaded, setLoaded] = useState<LoadResult | null>(null);
  const [delimiters, setDelimiters] = useState<number[]>([4]);
  const [other, setOther] = useState('');
  const [decimal, setDecimal] = useState('');
  const [group, setGroup] = useState('');
  const [qualifier, setQualifier] = useState('"');
  const [destination, setDestination] = useState('');
  const [preview, setPreview] = useState<Preview>({rows: []});
  const [error, setError] = useState<MessageDescriptor | null>(null);
  const [busy, setBusy] = useState(false);
  const detected = useRef(false);

  useEffect(() => {
    let live = true;
    void engine.client.host<LoadResult>('cellImportLoad', decode(source.bytes, encoding)).then(result => {
      if (!live) return;
      if (!detected.current) {
        detected.current = true;
        setDelimiters([result.delimiter]);
        setOther(result.delimiterChar || '');
        setDecimal(result.decimal);
        setGroup(result.group);
        setDestination(current => current || result.destination);
      }
      setLoaded(result);
    });
    return () => {
      live = false;
    };
  }, [engine, source, encoding]);

  const options = {
    delimiters: delimiters.filter(item => item !== OTHER),
    delimiterChar: delimiters.includes(OTHER) && other ? other : undefined,
    decimal,
    group,
    qualifier: qualifier === 'none' ? null : qualifier,
  };
  const optionsKey = JSON.stringify(options);

  useEffect(() => {
    if (!loaded) return;
    let live = true;
    void engine.client.host<Preview>('cellImportPreview', options).then(next => live && setPreview(next));
    return () => {
      live = false;
    };
  }, [engine, loaded, optionsKey]);

  const toggle = (value: number, on: boolean) => setDelimiters(current => (on ? [...current.filter(item => item !== value), value] : current.filter(item => item !== value)));

  const another = async () => {
    const file = await pickFile(TEXT_ACCEPT);
    if (!file) return;
    const next = await readSource(file);
    detected.current = false;
    setEncoding(detectEncoding(next.bytes));
    setSource(next);
  };

  const cancel = () => {
    void engine.client.host('cellImportClose');
    close();
  };

  const submit = async () => {
    if (!destination.trim()) {
      setError(message('This field is required.'));
      return;
    }
    setBusy(true);
    const result = await engine.client.host<string>('cellImportApply', options, destination.trim());
    setBusy(false);
    if (result !== 'No') {
      setError(message('The range is not valid.'));
      return;
    }
    close(true);
  };

  return (
    <Dialog size="w-[720px]">
      <DialogHeader>
        <Trans message="Import text data" />
      </DialogHeader>
      <DialogBody className="flex flex-col gap-14">
        <SourceRow name={source.name}>
          {fromFile && (
            <Button variant="text" size="xs" onClick={() => void another()}>
              <Trans message="Choose another file" />
            </Button>
          )}
        </SourceRow>
        <div className="grid grid-cols-2 gap-10">
          <Select label={<Trans message="Encoding" />} showSearchField selectedValue={encoding} onSelectionChange={(next: PrimitiveValue) => setEncoding(String(next))}>
            {ENCODINGS.map(([value, label]) => (
              <Option key={value} value={value} textLabel={trans(label)}>
                <Trans {...label} />
              </Option>
            ))}
          </Select>
          <TextField
            label={<Trans message="Put the data at" />}
            placeholder="$A$1"
            value={destination}
            invalid={!!error}
            errorMessage={error ? <Trans {...error} /> : undefined}
            onChange={event => {
              setDestination(event.target.value);
              setError(null);
            }}
          />
        </div>
        <div className="flex flex-wrap items-center gap-x-16 gap-y-8">
          <span className="text-sm text-muted">
            <Trans message="Separators" />
          </span>
          {DELIMITERS.map(([value, label]) => (
            <Checkbox key={value} checked={delimiters.includes(value)} onChange={event => toggle(value, event.target.checked)}>
              <Trans {...label} />
            </Checkbox>
          ))}
          <Checkbox checked={delimiters.includes(OTHER)} onChange={event => toggle(OTHER, event.target.checked)}>
            <Trans message="Other" />
          </Checkbox>
          {delimiters.includes(OTHER) && <TextField size="sm" className="w-[56px]" aria-label={trans(message('Other'))} maxLength={1} value={other} onChange={event => setOther(event.target.value)} />}
        </div>
        <div className="grid grid-cols-3 gap-10">
          <TextField label={<Trans message="Decimal separator" />} maxLength={1} value={decimal} onChange={event => setDecimal(event.target.value)} />
          <TextField label={<Trans message="Thousands separator" />} maxLength={1} value={group} onChange={event => setGroup(event.target.value)} />
          <Select label={<Trans message="Text qualifier" />} selectedValue={qualifier} onSelectionChange={(next: PrimitiveValue) => setQualifier(String(next))}>
            <Option value={'"'}>"</Option>
            <Option value="'">'</Option>
            <Option value="none">
              <Trans message="None" />
            </Option>
          </Select>
        </div>
        <div className="flex flex-col gap-6">
          <span className="text-sm text-muted">
            <Trans message="Preview" />
          </span>
          <PreviewTable rows={preview.rows} />
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={cancel}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" disabled={!loaded || busy} onClick={() => void submit()}>
          <Trans message="Import" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

const URL_IMPORT_TIMEOUT_MS = 120000;

function isWebAddress(value: string) {
  try {
    const {protocol} = new URL(value);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}

function waitForUrl(engine: EngineHandle, token: number): Promise<Uint8Array | null> {
  return new Promise(resolve => {
    let timer = 0;
    const check = () => {
      const value = engine.store.get('cell:import-url')?.[0] as {token?: number; ok?: boolean; bytes?: Uint8Array | null} | undefined;
      if (!value || value.token !== token) return;
      off();
      window.clearTimeout(timer);
      resolve(value.ok && value.bytes ? new Uint8Array(value.bytes) : null);
    };
    const off = engine.store.subscribe('cell:import-url', check);
    timer = window.setTimeout(() => {
      off();
      resolve(null);
    }, URL_IMPORT_TIMEOUT_MS);
    check();
  });
}

export function ImportUrlDialog() {
  const {close} = useDialogContext();
  const engine = useEngine();
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageDescriptor | null>(null);

  const submit = async () => {
    const value = url.replace(/\s/g, '');
    if (!value) {
      setError(message('This field is required.'));
      return;
    }
    if (!isWebAddress(value)) {
      setError(message('The file at this address could not be loaded.'));
      return;
    }
    setBusy(true);
    setError(null);
    const token = await engine.client.host<number>('cellImportUrl', value);
    const bytes = await waitForUrl(engine, token);
    setBusy(false);
    if (!bytes) {
      setError(message('The file at this address could not be loaded.'));
      return;
    }
    close({name: value, bytes});
  };

  return (
    <Dialog size="w-[480px]">
      <DialogHeader>
        <Trans message="Import data from a web address" />
      </DialogHeader>
      <DialogBody className="flex flex-col gap-12">
        <TextField
          autoFocus
          type="url"
          label={<Trans message="Address of a text or CSV file" />}
          placeholder="https://"
          value={url}
          disabled={busy}
          invalid={!!error}
          errorMessage={error ? <Trans {...error} /> : undefined}
          onChange={event => {
            setUrl(event.target.value);
            setError(null);
          }}
          onKeyDown={event => event.key === 'Enter' && !busy && void submit()}
        />
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" disabled={busy} startIcon={busy ? <Spinner size="xs" tone="current" /> : null} onClick={() => void submit()}>
          <Trans message="Continue" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

function ImportXmlDialog({name, rows}: {name: string; rows: string[][]}) {
  const {close} = useDialogContext();
  const engine = useEngine();
  const {trans} = useTrans();
  const [newSheet, setNewSheet] = useState(true);
  const [destination, setDestination] = useState('');
  const [error, setError] = useState<MessageDescriptor | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void engine.client.host<string>('cellImportDestination').then(value => setDestination(current => current || value));
  }, [engine]);

  const submit = async () => {
    if (!newSheet && !destination.trim()) {
      setError(message('This field is required.'));
      return;
    }
    setBusy(true);
    const result = await engine.client.host<{error: string | null}>('cellImportRows', rows, newSheet ? null : destination.trim());
    setBusy(false);
    if (result.error) {
      setError(message('The range is not valid.'));
      return;
    }
    close(true);
  };

  return (
    <Dialog size="w-[640px]">
      <DialogHeader>
        <Trans message="Import XML data" />
      </DialogHeader>
      <DialogBody className="flex flex-col gap-14">
        <SourceRow name={name}>
          <span className="flex-shrink-0 text-xs text-muted">
            <Trans message=":count rows" values={{count: Math.max(0, rows.length - 1)}} />
          </span>
        </SourceRow>
        <RadioGroup label={<Trans message="Put the data in" />} orientation="vertical" className="flex flex-col gap-8">
          <Radio name="xml-target" checked={newSheet} onChange={() => setNewSheet(true)}>
            <Trans message="A new sheet" />
          </Radio>
          <Radio name="xml-target" checked={!newSheet} onChange={() => setNewSheet(false)}>
            <Trans message="This sheet, starting at" />
          </Radio>
        </RadioGroup>
        {!newSheet && (
          <TextField
            aria-label={trans(message('This sheet, starting at'))}
            placeholder="$A$1"
            value={destination}
            invalid={!!error}
            errorMessage={error ? <Trans {...error} /> : undefined}
            onChange={event => {
              setDestination(event.target.value);
              setError(null);
            }}
          />
        )}
        <div className="flex flex-col gap-6">
          <span className="text-sm text-muted">
            <Trans message="Preview" />
          </span>
          <PreviewTable rows={rows.slice(0, 20).map(row => row.slice(0, 30))} />
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" disabled={busy} onClick={() => void submit()}>
          <Trans message="Import" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

export async function openXmlImport(engine: EngineHandle, file: File) {
  const rows = flattenXml(decodeXml((await readSource(file)).bytes));
  if (!rows) {
    toast.danger(message('This XML file could not be read as a table.'));
    return;
  }
  await openEngineDialog(engine, ImportXmlDialog, {name: file.name, rows});
}
