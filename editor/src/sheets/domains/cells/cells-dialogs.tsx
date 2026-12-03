import {useState} from 'react';
import {message, type MessageDescriptor, Trans} from '../../../i18n';
import {Button, Checkbox, Dialog, DialogBody, DialogFooter, DialogHeader, Radio, RadioGroup, useDialogContext} from '../../../ui';
import {NumberField} from '../../../shell/number-field';
import {PASTE_KIND, type SpecialPasteSpec} from './paste';

function Footer({onConfirm}: {onConfirm: () => void}) {
  const {close} = useDialogContext();
  return (
    <DialogFooter>
      <Button onClick={() => close()}>
        <Trans message="Cancel" />
      </Button>
      <Button variant="flat" color="primary" onClick={onConfirm}>
        <Trans message="OK" />
      </Button>
    </DialogFooter>
  );
}

export function SizeDialog({row, value, max}: {row: boolean; value: number; max: number}) {
  const {close} = useDialogContext();
  const [size, setSize] = useState(value);
  const confirm = () => close(size);
  return (
    <Dialog size="xs">
      <DialogHeader>{row ? <Trans message="Row height" /> : <Trans message="Column width" />}</DialogHeader>
      <DialogBody>
        <div
          onKeyDown={event => {
            if (event.key === 'Enter') requestAnimationFrame(confirm);
          }}
        >
          <NumberField
            label={row ? <Trans message="Height in points" /> : <Trans message="Width in characters" />}
            value={size}
            min={0}
            max={max}
            step={row ? 0.75 : 1}
            decimals={2}
            onChange={setSize}
          />
        </div>
      </DialogBody>
      <Footer onConfirm={confirm} />
    </Dialog>
  );
}

const OPERATION = {none: 0, add: 1, subtract: 2, multiply: 3, divide: 4} as const;

const KIND_ROWS: [number, MessageDescriptor][][] = [
  [
    [PASTE_KIND.all, message('All')],
    [PASTE_KIND.formulas, message('Formulas')],
    [PASTE_KIND.values, message('Values')],
    [PASTE_KIND.formatting, message('Formats')],
    [PASTE_KIND.comments, message('Comments')],
    [PASTE_KIND.columnWidth, message('Column widths')],
  ],
  [
    [PASTE_KIND.allButBorders, message('All except borders')],
    [PASTE_KIND.formulaFormatting, message('Formulas & formatting')],
    [PASTE_KIND.formulaColumnWidth, message('Formulas & column widths')],
    [PASTE_KIND.formulaNumberFormat, message('Formulas & number formats')],
    [PASTE_KIND.valueNumberFormat, message('Values & number formats')],
    [PASTE_KIND.valueFormatting, message('Values & formatting')],
  ],
];

const OPERATIONS: [number, MessageDescriptor][] = [
  [OPERATION.none, message('None')],
  [OPERATION.add, message('Add')],
  [OPERATION.subtract, message('Subtract')],
  [OPERATION.multiply, message('Multiply')],
  [OPERATION.divide, message('Divide')],
];

const NO_OPERATION = new Set<number>([PASTE_KIND.formatting, PASTE_KIND.comments, PASTE_KIND.columnWidth]);

export function PasteSpecialDialog() {
  const {close} = useDialogContext();
  const [kind, setKind] = useState<number>(PASTE_KIND.all);
  const [operation, setOperation] = useState<number>(OPERATION.none);
  const [transpose, setTranspose] = useState(false);
  const [skipBlanks, setSkipBlanks] = useState(false);
  const operationOff = NO_OPERATION.has(kind);
  const heading = 'mb-8 text-xs font-semibold uppercase tracking-wide text-muted';
  return (
    <Dialog size="md">
      <DialogHeader>
        <Trans message="Paste special" />
      </DialogHeader>
      <DialogBody>
        <div className="flex flex-col gap-20">
          <section>
            <div className={heading}>
              <Trans message="Paste" />
            </div>
            <RadioGroup size="sm">
              <div className="grid grid-cols-2 gap-x-24 gap-y-10">
                {KIND_ROWS[0].map((left, index) => {
                  const right = KIND_ROWS[1][index];
                  return [left, right].map(([value, label]) => (
                    <Radio key={value} value={String(value)} checked={kind === value} onChange={() => setKind(value)}>
                      <Trans {...label} />
                    </Radio>
                  ));
                })}
              </div>
            </RadioGroup>
          </section>
          <section>
            <div className={heading}>
              <Trans message="Operation" />
            </div>
            <RadioGroup size="sm" disabled={operationOff}>
              <div className="grid grid-cols-2 gap-x-24 gap-y-10">
                {OPERATIONS.map(([value, label]) => (
                  <Radio key={value} value={String(value)} checked={operation === value} onChange={() => setOperation(value)}>
                    <Trans {...label} />
                  </Radio>
                ))}
              </div>
            </RadioGroup>
          </section>
          <div className="flex flex-wrap gap-x-24 gap-y-10">
            <Checkbox size="sm" checked={skipBlanks} onChange={event => setSkipBlanks(event.target.checked)}>
              <Trans message="Skip blanks" />
            </Checkbox>
            <Checkbox size="sm" checked={transpose} onChange={event => setTranspose(event.target.checked)}>
              <Trans message="Transpose" />
            </Checkbox>
          </div>
        </div>
      </DialogBody>
      <Footer
        onConfirm={() =>
          close({props: kind, operation: operationOff ? OPERATION.none : operation, transpose, skipBlanks} satisfies SpecialPasteSpec)
        }
      />
    </Dialog>
  );
}
