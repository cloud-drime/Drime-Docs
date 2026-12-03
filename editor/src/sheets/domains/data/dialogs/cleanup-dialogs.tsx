import {useEffect, useState} from 'react';
import {message, Trans, useTrans} from '../../../../i18n';
import {Button, Checkbox, Dialog, DialogBody, DialogFooter, DialogHeader, Option, type PrimitiveValue, Select, TextField, useDialogContext} from '../../../../ui';
import {useEngine, useEngineValue} from '../../../../engine/engine-context';

interface DuplicateColumn {
  name: string;
  checked: boolean;
}

export function DuplicatesDialog({initial}: {initial: {hasHeaders: boolean; columns: DuplicateColumn[]}}) {
  const {close} = useDialogContext();
  const engine = useEngine();
  const [hasHeaders, setHasHeaders] = useState(initial.hasHeaders);
  const [columns, setColumns] = useState(initial.columns);
  const all = columns.every(column => column.checked);
  const some = columns.some(column => column.checked);

  const changeHeaders = async (value: boolean) => {
    setHasHeaders(value);
    const next = await engine.client.host<DuplicateColumn[]>('cellDuplicatesHeaders', value);
    setColumns(next.map((column, index) => ({...column, checked: columns[index]?.checked ?? true})));
  };

  const cancel = () => {
    void engine.client.host('cellDuplicatesCancel');
    close();
  };

  return (
    <Dialog size="w-[440px]">
      <DialogHeader>
        <Trans message="Remove duplicates" />
      </DialogHeader>
      <DialogBody className="flex flex-col gap-12">
        <p className="text-sm text-muted">
          <Trans message="Rows whose values match in every column you choose are removed. The first one is kept." />
        </p>
        <Checkbox checked={hasHeaders} onChange={event => void changeHeaders(event.target.checked)}>
          <Trans message="Data has a header row" />
        </Checkbox>
        <div className="flex flex-col rounded-xl border border-divider p-6">
          <label className="flex h-32 items-center gap-8 rounded-lg px-6 text-sm font-medium hover:bg-hover">
            <Checkbox size="sm" checked={all} isIndeterminate={some && !all} onChange={() => setColumns(columns.map(column => ({...column, checked: !all})))} />
            <Trans message="Select all" />
          </label>
          <div className="docs-scrollbar flex max-h-[240px] flex-col overflow-y-auto">
            {columns.map((column, index) => (
              <label key={index} className="flex h-32 items-center gap-8 rounded-lg px-6 text-sm hover:bg-hover">
                <Checkbox size="sm" checked={column.checked} onChange={() => setColumns(columns.map((item, i) => (i === index ? {...item, checked: !item.checked} : item)))} />
                <span className="truncate">{column.name}</span>
              </label>
            ))}
          </div>
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={cancel}>
          <Trans message="Cancel" />
        </Button>
        <Button
          variant="flat"
          color="primary"
          disabled={!some}
          onClick={() => {
            void engine.client.host('cellDuplicatesApply', columns.map(column => column.checked));
            close(true);
          }}
        >
          <Trans message="Remove duplicates" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

interface ImportState {
  ready: boolean;
  delimiter: number;
  delimiterChar: string;
  decimal: string;
  group: string;
}

const SEPARATORS = [
  {value: 4, label: <Trans message="Comma" />},
  {value: 2, label: <Trans message="Semicolon" />},
  {value: 3, label: <Trans message="Colon" />},
  {value: 1, label: <Trans message="Tab" />},
  {value: 5, label: <Trans message="Space" />},
];

const UTF8_CODE_PAGE = 46;

export function TextToColumnsDialog() {
  const {close} = useDialogContext();
  const engine = useEngine();
  const {trans} = useTrans();
  const state = useEngineValue('cell:text-import', args => (args[0] as ImportState | undefined) ?? null, null);
  const [delimiters, setDelimiters] = useState<number[] | null>(null);
  const [other, setOther] = useState('');
  const [otherOn, setOtherOn] = useState(false);
  const [decimal, setDecimal] = useState('');
  const [group, setGroup] = useState('');
  const [qualifier, setQualifier] = useState('"');
  const [preview, setPreview] = useState<string[][]>([]);

  useEffect(() => {
    engine.store.set('cell:text-import', undefined);
    void engine.client.host('cellTextToColumnsStart');
  }, [engine]);

  useEffect(() => {
    if (!state?.ready || delimiters) return;
    setDelimiters(state.delimiter > 0 ? [state.delimiter] : []);
    if (state.delimiterChar) {
      setOther(state.delimiterChar);
      setOtherOn(true);
    }
    setDecimal(state.decimal);
    setGroup(state.group);
  }, [state, delimiters]);

  const options = {
    delimiters: delimiters ?? [4],
    delimiterChar: otherOn && other ? other : undefined,
    decimal,
    group,
    qualifier: qualifier === 'none' ? null : qualifier,
    codePage: UTF8_CODE_PAGE,
  };

  useEffect(() => {
    if (!state?.ready || !delimiters) return;
    void engine.client.host<string[][]>('cellTextToColumnsPreview', options).then(setPreview);
  }, [engine, state, JSON.stringify(options)]);

  const toggle = (value: number) => setDelimiters(current => (current ?? []).includes(value) ? (current ?? []).filter(item => item !== value) : [...(current ?? []), value]);

  return (
    <Dialog size="w-[640px]">
      <DialogHeader>
        <Trans message="Split text to columns" />
      </DialogHeader>
      <DialogBody className="flex min-h-[420px] flex-col gap-14">
        {state && !state.ready ? (
          <p className="text-sm text-muted">
            <Trans message="Select cells in one column that contain text to split." />
          </p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-x-16 gap-y-8">
              <span className="text-sm text-muted">
                <Trans message="Separators" />
              </span>
              {SEPARATORS.map(item => (
                <Checkbox key={item.value} checked={(delimiters ?? []).includes(item.value)} onChange={() => toggle(item.value)}>
                  {item.label}
                </Checkbox>
              ))}
              <Checkbox checked={otherOn} onChange={event => setOtherOn(event.target.checked)}>
                <Trans message="Other" />
              </Checkbox>
              {otherOn && <TextField size="sm" className="w-[56px]" aria-label={trans(message('Other'))} maxLength={1} value={other} onChange={event => setOther(event.target.value)} />}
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
            <div className="docs-scrollbar max-h-[240px] overflow-auto rounded-xl border border-divider">
              <table className="w-full border-collapse text-xs">
                <tbody>
                  {preview.map((cells, row) => (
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
          </>
        )}
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button
          variant="flat"
          color="primary"
          disabled={!state?.ready}
          onClick={() => {
            void engine.client.host('cellTextToColumnsApply', options);
            close(true);
          }}
        >
          <Trans message="Split" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
