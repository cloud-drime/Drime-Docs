import {type KeyboardEvent, type ReactNode, useRef, useState} from 'react';
import {Button, Checkbox, ComboBox, Dialog, DialogBody, DialogFooter, DialogHeader, Option, Radio, RadioGroup, TextField, useDialogContext} from '../../../ui';
import {message, Trans, useTrans} from '../../../i18n';
import {useEngine} from '../../../engine/engine-context';
import {CmField, FieldGroup, NumberField, SelectField} from './table-fields';
import {AUTO_FIT, cmToMm, mmToCm, SEPARATOR} from './table-wire';

const MAX_TABLE_COLUMNS = 63;
const MAX_TABLE_ROWS = 100;
const MAX_INSERTED_COLUMNS = 64;

export function useEnterToConfirm(confirm: () => void) {
  const latest = useRef(confirm);
  latest.current = confirm;
  return (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' && (event.target as HTMLElement).tagName === 'INPUT') {
      event.preventDefault();
      requestAnimationFrame(() => latest.current());
    }
  };
}

function Footer({onConfirm, disabled, confirm}: {onConfirm: () => void; disabled?: boolean; confirm?: ReactNode}) {
  const {close} = useDialogContext();
  return (
    <DialogFooter>
      <Button onClick={() => close()}>
        <Trans message="Cancel" />
      </Button>
      <Button variant="flat" color="primary" disabled={disabled} onClick={onConfirm}>
        {confirm ?? <Trans message="OK" />}
      </Button>
    </DialogFooter>
  );
}

export interface TableSize {
  columns: number;
  rows: number;
}

export function TableSizeDialog({split}: {split?: boolean}) {
  const {close} = useDialogContext();
  const [columns, setColumns] = useState(2);
  const [rows, setRows] = useState(2);
  const onKeyDown = useEnterToConfirm(() => close({columns, rows} satisfies TableSize));
  return (
    <Dialog size="xs">
      <DialogHeader>{split ? <Trans message="Split cell" /> : <Trans message="Table size" />}</DialogHeader>
      <DialogBody>
        <div className="flex flex-col gap-12" onKeyDown={onKeyDown}>
          <NumberField label={<Trans message="Number of columns" />} value={columns} min={1} max={MAX_TABLE_COLUMNS} onChange={setColumns} />
          <NumberField label={<Trans message="Number of rows" />} value={rows} min={1} max={MAX_TABLE_ROWS} onChange={setRows} />
        </div>
      </DialogBody>
      <Footer onConfirm={() => close({columns, rows} satisfies TableSize)} />
    </Dialog>
  );
}

export interface CellsAddResult {
  row: boolean;
  before: boolean;
  count: number;
}

export function CellsAddDialog() {
  const {close} = useDialogContext();
  const [row, setRow] = useState(true);
  const [before, setBefore] = useState(true);
  const [count, setCount] = useState(1);
  const max = row ? MAX_TABLE_ROWS : MAX_INSERTED_COLUMNS;
  const onKeyDown = useEnterToConfirm(() => close({row, before, count} satisfies CellsAddResult));
  return (
    <Dialog size="xs">
      <DialogHeader>
        <Trans message="Insert several" />
      </DialogHeader>
      <DialogBody>
        <div className="flex flex-col gap-12" onKeyDown={onKeyDown}>
          <div className="grid grid-cols-2 gap-8">
            <SelectField
              value={row ? 0 : 1}
              onChange={value => {
                const nextRow = value === 0;
                setRow(nextRow);
                setCount(current => Math.min(current, nextRow ? MAX_TABLE_ROWS : MAX_INSERTED_COLUMNS));
              }}
              options={[
                {value: 0, label: <Trans message="Rows" />},
                {value: 1, label: <Trans message="Columns" />},
              ]}
            />
            <NumberField value={count} min={1} max={max} onChange={setCount} />
          </div>
          <RadioGroup orientation="vertical" size="sm">
            <Radio value="before" checked={before} onChange={() => setBefore(true)}>
              {row ? <Trans message="Above the cursor" /> : <Trans message="To the left" />}
            </Radio>
            <Radio value="after" checked={!before} onChange={() => setBefore(false)}>
              {row ? <Trans message="Below the cursor" /> : <Trans message="To the right" />}
            </Radio>
          </RadioGroup>
        </div>
      </DialogBody>
      <Footer onConfirm={() => close({row, before, count} satisfies CellsAddResult)} />
    </Dialog>
  );
}

export function CellsRemoveDialog() {
  const {close} = useDialogContext();
  const [choice, setChoice] = useState<'left' | 'row' | 'col'>('left');
  return (
    <Dialog size="xs">
      <DialogHeader>
        <Trans message="Delete cells" />
      </DialogHeader>
      <DialogBody>
        <RadioGroup orientation="vertical" size="sm">
          <Radio value="left" checked={choice === 'left'} onChange={() => setChoice('left')}>
            <Trans message="Shift cells left" />
          </Radio>
          <Radio value="row" checked={choice === 'row'} onChange={() => setChoice('row')}>
            <Trans message="Delete entire row" />
          </Radio>
          <Radio value="col" checked={choice === 'col'} onChange={() => setChoice('col')}>
            <Trans message="Delete entire column" />
          </Radio>
        </RadioGroup>
      </DialogBody>
      <Footer onConfirm={() => close(choice)} />
    </Dialog>
  );
}

export interface TableToTextResult {
  type: number;
  separator?: number;
  nested: boolean;
}

export function TableToTextDialog() {
  const {close} = useDialogContext();
  const {trans} = useTrans();
  const [choice, setChoice] = useState<'para' | 'tabs' | 'semi' | 'other'>('tabs');
  const [other, setOther] = useState('-');
  const [nested, setNested] = useState(true);

  const select = (next: typeof choice) => {
    setChoice(next);
    if (next !== 'para') setNested(true);
  };

  const empty = choice === 'other' && other === '';
  const confirm = () => {
    const type = choice === 'para' ? SEPARATOR.paragraph : choice === 'tabs' ? SEPARATOR.tab : SEPARATOR.symbol;
    const separator = choice === 'semi' ? ';'.charCodeAt(0) : choice === 'other' ? other.charCodeAt(0) : undefined;
    close({type, separator, nested} satisfies TableToTextResult);
  };
  const onKeyDown = useEnterToConfirm(() => {
    if (!empty) confirm();
  });

  return (
    <Dialog size="xs">
      <DialogHeader>
        <Trans message="Convert table to text" />
      </DialogHeader>
      <DialogBody>
        <div className="flex flex-col gap-12" onKeyDown={onKeyDown}>
          <FieldGroup title={<Trans message="Separate text with" />}>
            <RadioGroup orientation="vertical" size="sm">
              <Radio value="para" checked={choice === 'para'} onChange={() => select('para')}>
                <Trans message="Paragraph marks" />
              </Radio>
              <Radio value="tabs" checked={choice === 'tabs'} onChange={() => select('tabs')}>
                <Trans message="Tabs" />
              </Radio>
              <Radio value="semi" checked={choice === 'semi'} onChange={() => select('semi')}>
                <Trans message="Semicolons" />
              </Radio>
              <div className="flex items-center gap-10">
                <Radio value="other" checked={choice === 'other'} onChange={() => select('other')}>
                  <Trans message="Other" />
                </Radio>
                <TextField
                  className="w-[56px]"
                  maxLength={1}
                  aria-label={trans(message('Other'))}
                  value={other}
                  disabled={choice !== 'other'}
                  errorMessage={empty ? <Trans message="Type a character for the custom separator." /> : undefined}
                  onChange={event => setOther(event.target.value)}
                />
              </div>
            </RadioGroup>
          </FieldGroup>
          <Checkbox size="sm" checked={nested} disabled={choice !== 'para'} onChange={event => setNested(event.target.checked)}>
            <Trans message="Convert nested tables" />
          </Checkbox>
        </div>
      </DialogBody>
      <Footer onConfirm={confirm} disabled={empty} />
    </Dialog>
  );
}

export interface TextToTableState {
  rows: number;
  columns: number;
  autoFit: number;
  fit: number;
  separatorType: number;
  separator: number | null;
}

export interface TextToTableResult {
  autoFit: number;
  fit: number;
}

let lastOtherSeparator = '-';

export function TextToTableDialog({initial}: {initial: TextToTableState}) {
  const {close} = useDialogContext();
  const engine = useEngine();
  const {trans} = useTrans();
  const [rows, setRows] = useState(initial.rows);
  const [columns, setColumns] = useState(initial.columns);
  const [autoFit, setAutoFit] = useState(initial.autoFit);
  const [width, setWidth] = useState<number>(() => (initial.fit > -1 ? (mmToCm(initial.fit) as number) : -1));
  const initialSymbol = initial.separatorType === SEPARATOR.symbol && initial.separator !== null ? String.fromCharCode(initial.separator) : null;
  const [choice, setChoice] = useState<'para' | 'tabs' | 'semi' | 'other'>(
    initial.separatorType === SEPARATOR.paragraph ? 'para' : initial.separatorType === SEPARATOR.tab ? 'tabs' : initialSymbol === ';' ? 'semi' : 'other',
  );
  const [other, setOther] = useState(initialSymbol && initialSymbol !== ';' ? initialSymbol : lastOtherSeparator);

  const sync = async (change: object) => {
    const size = await engine.client.host<{rows: number; columns: number} | null>('tablesPreConvertSet', change);
    if (size) {
      setRows(size.rows);
      setColumns(size.columns);
    }
  };

  const select = (next: typeof choice) => {
    setChoice(next);
    if (next === 'para') void sync({separatorType: SEPARATOR.paragraph});
    else if (next === 'tabs') void sync({separatorType: SEPARATOR.tab});
    else if (next === 'semi') void sync({separator: ';'.charCodeAt(0)});
    else if (other) void sync({separator: other.charCodeAt(0)});
  };

  const empty = choice === 'other' && other === '';

  const confirm = () => {
    if (choice === 'other') lastOtherSeparator = other;
    close({autoFit, fit: autoFit === AUTO_FIT.fixed ? cmToMm(width) : -1} satisfies TextToTableResult);
  };
  const onKeyDown = useEnterToConfirm(() => {
    if (!empty) confirm();
  });

  return (
    <Dialog size="sm">
      <DialogHeader>
        <Trans message="Convert text to table" />
      </DialogHeader>
      <DialogBody>
        <div className="flex flex-col gap-16" onKeyDown={onKeyDown}>
          <FieldGroup title={<Trans message="Table size" />}>
            <div className="grid grid-cols-2 gap-8">
              <NumberField
                label={<Trans message="Columns" />}
                value={columns}
                min={1}
                max={MAX_TABLE_COLUMNS}
                onChange={value => {
                  setColumns(value);
                  void sync({columns: value});
                }}
              />
              <NumberField label={<Trans message="Rows" />} value={rows} min={1} max={MAX_TABLE_ROWS} disabled onChange={setRows} />
            </div>
          </FieldGroup>
          <FieldGroup title={<Trans message="Autofit behavior" />}>
            <RadioGroup orientation="vertical" size="sm">
              <div className="flex items-center gap-10">
                <Radio value="fixed" checked={autoFit === AUTO_FIT.fixed} onChange={() => setAutoFit(AUTO_FIT.fixed)}>
                  <Trans message="Fixed column width" />
                </Radio>
                <CmField
                  className="w-[110px]"
                  value={width}
                  min={0.42}
                  max={55.87}
                  autoLabel={trans(message('Auto'))}
                  disabled={autoFit !== AUTO_FIT.fixed}
                  onChange={setWidth}
                />
              </div>
              <Radio value="contents" checked={autoFit === AUTO_FIT.content} onChange={() => setAutoFit(AUTO_FIT.content)}>
                <Trans message="Autofit to contents" />
              </Radio>
              <Radio value="window" checked={autoFit === AUTO_FIT.window} onChange={() => setAutoFit(AUTO_FIT.window)}>
                <Trans message="Autofit to window" />
              </Radio>
            </RadioGroup>
          </FieldGroup>
          <FieldGroup title={<Trans message="Separate text at" />}>
            <RadioGroup orientation="vertical" size="sm">
              <Radio value="para" checked={choice === 'para'} onChange={() => select('para')}>
                <Trans message="Paragraphs" />
              </Radio>
              <Radio value="tabs" checked={choice === 'tabs'} onChange={() => select('tabs')}>
                <Trans message="Tabs" />
              </Radio>
              <Radio value="semi" checked={choice === 'semi'} onChange={() => select('semi')}>
                <Trans message="Semicolons" />
              </Radio>
              <div className="flex items-center gap-10">
                <Radio value="other" checked={choice === 'other'} onChange={() => select('other')}>
                  <Trans message="Other" />
                </Radio>
                <TextField
                  className="w-[56px]"
                  maxLength={1}
                  aria-label={trans(message('Other'))}
                  value={other}
                  disabled={choice !== 'other'}
                  errorMessage={empty ? <Trans message="Type a character for the custom separator." /> : undefined}
                  onChange={event => {
                    setOther(event.target.value);
                    if (event.target.value) void sync({separator: event.target.value.charCodeAt(0)});
                  }}
                />
              </div>
            </RadioGroup>
          </FieldGroup>
        </div>
      </DialogBody>
      <Footer onConfirm={confirm} disabled={empty} />
    </Dialog>
  );
}

export interface FormulaState {
  formula: string;
  format: string;
  formats: string[];
  bookmarks: string[];
}

export interface FormulaResult {
  formula: string;
  format: string;
}

const FUNCTIONS: [string, boolean][] = [
  ['ABS', true],
  ['AND', true],
  ['AVERAGE', true],
  ['COUNT', true],
  ['DEFINED', true],
  ['FALSE', false],
  ['IF', true],
  ['INT', true],
  ['MAX', true],
  ['MIN', true],
  ['MOD', true],
  ['NOT', true],
  ['OR', true],
  ['PRODUCT', true],
  ['ROUND', true],
  ['SIGN', true],
  ['SUM', true],
  ['TRUE', false],
];

export function TableFormulaDialog({initial}: {initial: FormulaState}) {
  const {close} = useDialogContext();
  const [formula, setFormula] = useState(initial.formula ?? '=');
  const [format, setFormat] = useState(initial.format ?? '');
  const inputRef = useRef<HTMLInputElement>(null);

  const trimmed = formula.trim();
  const invalid = trimmed === '' || trimmed === '=';
  const onKeyDown = useEnterToConfirm(() => {
    if (!invalid) close({formula, format} satisfies FormulaResult);
  });

  const insertAtCursor = (text: string, caretOffset: number) => {
    const input = inputRef.current;
    const end = input?.selectionEnd ?? formula.length;
    setFormula(formula.substring(0, end) + text + formula.substring(end));
    requestAnimationFrame(() => {
      input?.focus();
      input?.setSelectionRange(end + caretOffset, end + caretOffset);
    });
  };

  return (
    <Dialog size="sm">
      <DialogHeader>
        <Trans message="Formula settings" />
      </DialogHeader>
      <DialogBody>
        <div className="flex flex-col gap-12" onKeyDown={onKeyDown}>
          <TextField label={<Trans message="Formula" />} value={formula} inputRef={inputRef} autoFocus onChange={event => setFormula(event.target.value)} />
          <ComboBox
            allowCustomValue
            label={<Trans message="Number format" />}
            inputValue={format}
            onInputValueChange={setFormat}
            onItemSelected={value => setFormat(String(value))}
          >
            {initial.formats.map(item => (
              <Option key={item} value={item}>
                {item}
              </Option>
            ))}
          </ComboBox>
          <div className="grid grid-cols-2 gap-8">
            <SelectField
              label={<Trans message="Paste function" />}
              value=""
              onChange={name => {
                const entry = FUNCTIONS.find(([key]) => key === name);
                if (entry) insertAtCursor(entry[1] ? `${entry[0]}()` : entry[0], entry[0].length + (entry[1] ? 1 : 0));
              }}
              options={[
                {value: '', label: <Trans message="Paste function" />},
                ...FUNCTIONS.map(([name]) => ({value: name, label: name})),
              ]}
            />
            <SelectField
              label={<Trans message="Paste bookmark" />}
              value=""
              disabled={initial.bookmarks.length === 0}
              onChange={name => {
                if (name) insertAtCursor(name, name.length);
              }}
              options={[{value: '', label: <Trans message="Paste bookmark" />}, ...initial.bookmarks.map(name => ({value: name, label: name}))]}
            />
          </div>
        </div>
      </DialogBody>
      <Footer disabled={invalid} onConfirm={() => close({formula, format} satisfies FormulaResult)} />
    </Dialog>
  );
}
