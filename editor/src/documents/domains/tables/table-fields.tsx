import {ReactNode, useRef, useState} from 'react';
import clsx from 'clsx';
import {ChevronDownIcon, ChevronUpIcon} from '@drime-docs/icons';
import {ColorPicker} from '../../../shell/color/color-picker';
import {message, Trans, useTrans} from '../../../i18n';
import {DialogTrigger, FIELD_FILL, FIELD_FILL_HOVER, Option, type PrimitiveValue, Select, TextField} from '../../../ui';
import {OfficePopoverSurface} from '../../../shell/toolbar/office-popover-surface';
import {BORDER_SIZES_PT, type HexColor} from './table-wire';

export function FieldGroup({title, children}: {title?: ReactNode; children: ReactNode}) {
  return (
    <div className="flex flex-col gap-10">
      {title && <div className="text-[13px] font-semibold text-main">{title}</div>}
      {children}
    </div>
  );
}

interface NumberFieldProps {
  label?: ReactNode;
  value: number | null;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  decimals?: number;
  unit?: string;
  disabled?: boolean;
  autoLabel?: string;
  autoValue?: number;
  className?: string;
}

export function NumberField({label, value, onChange, min, max, step = 1, decimals = 0, unit, disabled, autoLabel, autoValue = -1, className}: NumberFieldProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const {trans} = useTrans();
  const round = (input: number) => Number(input.toFixed(decimals));
  const clamp = (input: number) => round(Math.min(max, Math.max(min, input)));
  const isAuto = autoLabel !== undefined && value !== null && value < min;
  const text = value === null ? '' : isAuto ? autoLabel : `${round(value)}${unit ? ` ${unit}` : ''}`;

  const commit = (next: string | null) => {
    setDraft(null);
    if (next === null) return;
    const trimmed = next.trim();
    if (autoLabel !== undefined && (trimmed === '' || trimmed.toLowerCase() === autoLabel.toLowerCase())) {
      if (value !== autoValue) onChange(autoValue);
      return;
    }
    const parsed = parseFloat(trimmed.replace(',', '.'));
    if (Number.isNaN(parsed)) return;
    const result = clamp(parsed);
    if (result !== value) onChange(result);
  };

  const nudge = (delta: number) => {
    const base = isAuto || value === null ? min : value;
    const result = clamp(base + delta);
    setDraft(null);
    if (result !== value) onChange(result);
  };

  return (
    <TextField
      label={label}
      value={draft ?? text}
      disabled={disabled}
      className={className}
      inputMode="decimal"
      autoComplete="off"
      onChange={event => setDraft(event.target.value)}
      onFocus={event => event.target.select()}
      onBlur={() => commit(draft)}
      onKeyDown={event => {
        if (event.key === 'Enter') {
          event.preventDefault();
          commit(draft);
        } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
          event.preventDefault();
          nudge((event.key === 'ArrowUp' ? 1 : -1) * step * (event.shiftKey ? 10 : 1));
        } else if (event.key === 'Escape' && draft !== null) {
          event.stopPropagation();
          setDraft(null);
        }
      }}
      endAdornment={
        <div className="flex flex-col">
          <button
            type="button"
            tabIndex={-1}
            aria-label={trans(message('Increase'))}
            disabled={disabled}
            className="flex h-16 w-24 items-center justify-center rounded-[4px] text-muted enabled:hover:bg-hover enabled:hover:text-main disabled:opacity-40"
            onMouseDown={event => event.preventDefault()}
            onClick={() => nudge(step)}
          >
            <ChevronUpIcon size="xs" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label={trans(message('Decrease'))}
            disabled={disabled}
            className="flex h-16 w-24 items-center justify-center rounded-[4px] text-muted enabled:hover:bg-hover enabled:hover:text-main disabled:opacity-40"
            onMouseDown={event => event.preventDefault()}
            onClick={() => nudge(-step)}
          >
            <ChevronDownIcon size="xs" />
          </button>
        </div>
      }
    />
  );
}

export function CmField(props: Omit<NumberFieldProps, 'unit' | 'step' | 'decimals'>) {
  return <NumberField unit="cm" step={0.1} decimals={2} {...props} />;
}

export function SelectField<T extends string | number>({
  label,
  value,
  options,
  onChange,
  disabled,
  className,
}: {
  label?: ReactNode;
  value: T | null;
  options: {value: T; label: ReactNode}[];
  onChange: (value: T) => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <Select
      label={label}
      disabled={disabled}
      className={className}
      selectedValue={value}
      onSelectionChange={(next: PrimitiveValue) => {
        const picked = options.find(option => option.value === next);
        if (picked) onChange(picked.value);
      }}
    >
      {options.map(option => (
        <Option key={option.value} value={option.value}>
          {option.label}
        </Option>
      ))}
    </Select>
  );
}

export function BorderSizeSelect({value, onChange, disabled, label}: {value: number | null; onChange: (pt: number) => void; disabled?: boolean; label?: ReactNode}) {
  return (
    <SelectField
      label={label}
      value={value}
      onChange={onChange}
      disabled={disabled}
      options={BORDER_SIZES_PT.map(pt => ({
        value: pt,
        label: pt === 0 ? <Trans message="No borders" /> : <Trans message=":size pt" values={{size: pt}} />,
      }))}
    />
  );
}

export function ColorField({
  label,
  value,
  onChange,
  nullLabel,
  emptyText,
  disabled,
}: {
  label?: ReactNode;
  value: HexColor;
  onChange: (value: HexColor) => void;
  nullLabel: string;
  emptyText?: ReactNode;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  return (
    <div className="min-w-0">
      {label && <div className="mb-4 text-sm first-letter:capitalize">{label}</div>}
      <DialogTrigger type="popover" placement="bottom-start" offset={6} isOpen={open} onOpenChange={setOpen} triggerRef={triggerRef} moveFocusToDialog={false}>
        <button
          ref={triggerRef}
          type="button"
          disabled={disabled}
          aria-expanded={open}
          className={clsx(
            'docs-field docs-press flex h-42 w-full items-center gap-8 rounded-xl px-12 text-sm outline-none disabled:opacity-40',
            FIELD_FILL,
            FIELD_FILL_HOVER,
          )}
          onClick={() => setOpen(current => !current)}
        >
          <span
            className="h-20 w-20 flex-shrink-0 rounded border border-divider"
            style={{backgroundColor: value ?? 'transparent'}}
          />
          <span className="min-w-0 truncate">{value ? value.toUpperCase() : (emptyText ?? <Trans message="Automatic" />)}</span>
        </button>
        <OfficePopoverSurface>
          <ColorPicker
            value={value}
            title={label}
            empty={[{kind: nullLabel === 'Automatic' ? 'auto' : 'none', label: <Trans message={nullLabel} />, active: value === null, onPick: () => onChange(null)}]}
            onChange={onChange}
            onDone={() => setOpen(false)}
          />
        </OfficePopoverSurface>
      </DialogTrigger>
    </div>
  );
}
