import {useState} from 'react';
import {message, Trans, useTrans} from '../../../../i18n';
import {Button, Dialog, DialogBody, DialogFooter, DialogHeader, Option, type PrimitiveValue, Select, TextField, useDialogContext} from '../../../../ui';

export interface CsvOptions {
  delimiters: number[];
  delimiterChar?: string;
  qualifier: string | null;
}

const DELIMITERS = [
  {value: 4, label: <Trans message="Comma" />},
  {value: 2, label: <Trans message="Semicolon" />},
  {value: 3, label: <Trans message="Colon" />},
  {value: 1, label: <Trans message="Tab" />},
  {value: 5, label: <Trans message="Space" />},
  {value: -1, label: <Trans message="Other" />},
];

export function CsvDialog() {
  const {close} = useDialogContext();
  const {trans} = useTrans();
  const [delimiter, setDelimiter] = useState(4);
  const [other, setOther] = useState('');
  const [qualifier, setQualifier] = useState<string>('"');
  const ready = delimiter !== -1 || other.length === 1;

  const submit = () => {
    if (!ready) return;
    close({delimiters: delimiter === -1 ? [] : [delimiter], delimiterChar: delimiter === -1 ? other : undefined, qualifier: qualifier === 'none' ? null : qualifier} satisfies CsvOptions);
  };

  return (
    <Dialog size="w-[460px]">
      <DialogHeader>
        <Trans message="Download as CSV" />
      </DialogHeader>
      <DialogBody className="flex flex-col gap-14">
        <p className="text-sm text-muted">
          <Trans message="CSV keeps the values of the current sheet only. Formatting, formulas and the other sheets are not saved." />
        </p>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-10">
          <Select label={<Trans message="Separator" />} selectedValue={delimiter} onSelectionChange={(next: PrimitiveValue) => setDelimiter(Number(next))}>
            {DELIMITERS.map(item => (
              <Option key={item.value} value={item.value}>
                {item.label}
              </Option>
            ))}
          </Select>
          {delimiter === -1 && <TextField className="w-[72px]" aria-label={trans(message('Separator character'))} maxLength={1} value={other} autoFocus onChange={event => setOther(event.target.value)} />}
        </div>
        <Select label={<Trans message="Text qualifier" />} selectedValue={qualifier} onSelectionChange={(next: PrimitiveValue) => setQualifier(String(next))}>
          <Option value={'"'}>"</Option>
          <Option value="'">'</Option>
          <Option value="none">
            <Trans message="None" />
          </Option>
        </Select>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" disabled={!ready} onClick={submit}>
          <Trans message="Download" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
