import {useMemo, useState} from 'react';
import {Checkbox, Dialog, DialogBody, DialogHeader, useDialogContext} from '../../../../ui';
import {Trans} from '../../../../i18n';
import {DialogActions, LengthField, NumberField} from '../ui';
import {fromMM, toMM, useDocumentUnit} from '../units';
import {
  ColumnRow,
  makeEqual,
  maxColumns,
  MIN_COLUMN_WIDTH,
  redistribute,
  resizeColumns,
  roundDecimal,
  rowsFromProps,
} from '../columns-math';
import type {ColumnsState} from '../state';

export function ColumnsDialog({columns}: {columns: ColumnsState}) {
  const {close} = useDialogContext();
  const unit = useDocumentUnit();
  const total = columns.total;

  const minWidth = useMemo(() => {
    if (columns.equal || columns.cols.length < 2) return MIN_COLUMN_WIDTH;
    return Math.min(MIN_COLUMN_WIDTH, ...columns.cols.map(col => col.w));
  }, [columns]);

  const [rows, setRows] = useState<ColumnRow[]>(() => rowsFromProps(columns));
  const [equal, setEqual] = useState(columns.equal);
  const [separator, setSeparator] = useState(columns.sep);

  const num = rows.length;
  const columnLimit = Math.max(1, maxColumns(rows, total, equal, minWidth));

  const widthLimit = equal ? 1000000 : roundDecimal(fromMM(total - minWidth * (num - 1), unit));
  const spacingLimit = equal
    ? num > 1
      ? roundDecimal(fromMM((total - num * minWidth) / (num - 1), unit))
      : 0
    : roundDecimal(fromMM(total - minWidth * num, unit));

  const changeCount = (value: number) => {
    const next = Math.round(value);
    if (next === num) return;
    setRows(resizeColumns(rows, next, total, equal, minWidth));
  };

  const changeEqual = (checked: boolean) => {
    setEqual(checked);
    if (checked) setRows(makeEqual(rows, total, minWidth));
  };

  const changeWidth = (index: number, value: number) => {
    const shown = parseFloat(fromMM(rows[index].width, unit).toFixed(2));
    const difference = toMM(value - shown, unit);
    const updated = rows.map((row, i) => (i === index ? {...row, width: row.width + difference} : row));
    setRows(redistribute(updated, index, difference, 'width', minWidth));
  };

  const changeSpacing = (index: number, value: number) => {
    const shown = parseFloat(fromMM(rows[index].spacing, unit).toFixed(2));
    const difference = toMM(value - shown, unit);
    const updated = rows.map((row, i) => (i === index ? {...row, spacing: row.spacing + difference} : row));
    setRows(equal ? makeEqual(updated, total, minWidth) : redistribute(updated, index, difference, 'spacing', minWidth));
  };

  const confirm = () => {
    close({num, equal, sep: separator, cols: rows.map(row => ({w: row.width, space: row.spacing}))});
  };

  return (
    <Dialog size="md">
      <DialogHeader>
        <Trans message="Columns" />
      </DialogHeader>
      <DialogBody>
        <div className="flex flex-col gap-12">
          <div className="flex items-end justify-between gap-12">
            <span className="pb-10 text-sm">
              <Trans message="Number of columns" />
            </span>
            <NumberField className="w-112" value={num} min={1} max={Math.min(columnLimit, 30)} step={1} decimals={0} onChange={changeCount} />
          </div>

          <div className="grid grid-cols-[28px_1fr_1fr] gap-x-8 text-xs text-muted">
            <span>#</span>
            <span>
              <Trans message="Width" />
            </span>
            <span>
              <Trans message="Spacing" />
            </span>
          </div>
          <div className="docs-scrollbar -mb-2 -mt-8 flex max-h-[180px] flex-col gap-8 overflow-y-auto py-2 pr-4">
            {rows.map((row, index) => {
              const isLast = index === num - 1;
              return (
                <div key={index} className="grid grid-cols-[28px_1fr_1fr] items-center gap-x-8">
                  <span className="text-sm text-muted">{index + 1}</span>
                  <LengthField
                    value={fromMM(row.width, unit)}
                    min={roundDecimal(fromMM(minWidth, unit))}
                    max={widthLimit}
                    disabled={equal || (index === 0 && isLast)}
                    onChange={value => changeWidth(index, value)}
                  />
                  <LengthField
                    value={isLast ? null : fromMM(row.spacing, unit)}
                    min={0}
                    max={spacingLimit}
                    disabled={(equal && index !== 0) || isLast}
                    onChange={value => changeSpacing(index, value)}
                  />
                </div>
              );
            })}
          </div>

          <Checkbox checked={equal} disabled={num < 2} onChange={event => changeEqual(event.target.checked)}>
            <Trans message="Equal column width" />
          </Checkbox>
          <Checkbox checked={separator} disabled={num < 2} onChange={event => setSeparator(event.target.checked)}>
            <Trans message="Column divider" />
          </Checkbox>
        </div>
      </DialogBody>
      <DialogActions onConfirm={confirm} />
    </Dialog>
  );
}
