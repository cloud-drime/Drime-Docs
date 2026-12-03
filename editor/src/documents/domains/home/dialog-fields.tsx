import {ReactNode, useState} from 'react';
import clsx from 'clsx';
import {Trans} from '../../../i18n';
import {Checkbox, DialogTrigger, FIELD_FILL, FIELD_FILL_HOVER, Option, type PrimitiveValue, Select, TextField} from '../../../ui';
import {OfficePopoverSurface} from '../../../shell/toolbar/office-popover-surface';
import {ChevronDownIcon} from '@drime-docs/icons';
import {FontList} from '../../../shell/fonts/font-list';
import {ColorPicker} from '../../../shell/color/color-picker';
import {ColorSpec, specFromHex} from './color-controls';

const trim = (value: number) => String(parseFloat(value.toFixed(2)));

export function MetricField({
  label,
  value,
  onChange,
  step = 0.1,
  min = -55.87,
  max = 55.87,
  factor = 10,
  unit,
  allowAuto,
  disabled,
  className,
}: {
  label: ReactNode;
  value: number | null | undefined;
  onChange: (next: number) => void;
  step?: number;
  min?: number;
  max?: number;
  factor?: number;
  unit?: ReactNode;
  allowAuto?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const display = value === null || value === undefined || (allowAuto && value < 0) ? '' : trim(value / factor);
  return (
    <TextField
      type="number"
      inputMode="decimal"
      className={className}
      label={label}
      step={step}
      min={min}
      max={max}
      disabled={disabled}
      placeholder={allowAuto ? 'Auto' : undefined}
      value={draft ?? display}
      endAdornment={unit !== undefined ? <span className="text-xs text-muted">{unit}</span> : <span className="text-xs text-muted">cm</span>}
      onChange={event => {
        const text = event.target.value;
        setDraft(text);
        if (text === '') {
          if (allowAuto) onChange(-1);
          return;
        }
        const parsed = parseFloat(text);
        if (!Number.isNaN(parsed)) onChange(Math.min(max, Math.max(min, parsed)) * factor);
      }}
      onBlur={() => setDraft(null)}
    />
  );
}

export function NumberField(props: Omit<Parameters<typeof MetricField>[0], 'factor' | 'unit'> & {unit?: ReactNode}) {
  return <MetricField factor={1} unit={props.unit ?? ''} {...props} />;
}

export function CheckField({label, value, onChange, disabled}: {label: ReactNode; value: boolean | null | undefined; onChange: (next: boolean) => void; disabled?: boolean}) {
  return (
    <Checkbox checked={value === true} isIndeterminate={value === null || value === undefined} disabled={disabled} onChange={event => onChange(event.target.checked)}>
      {label}
    </Checkbox>
  );
}

export function SelectField<T extends string | number>({
  label,
  value,
  onChange,
  options,
  disabled,
  className,
  search,
}: {
  label: ReactNode;
  value: T | null | undefined;
  onChange: (next: T) => void;
  options: {value: T; label: ReactNode}[];
  disabled?: boolean;
  className?: string;
  search?: boolean;
}) {
  return (
    <Select
      className={className}
      label={label}
      disabled={disabled}
      showSearchField={search}
      selectedValue={value ?? undefined}
      onSelectionChange={(next: PrimitiveValue) => onChange(next as T)}
    >
      {options.map(option => (
        <Option key={String(option.value)} value={option.value}>
          {option.label}
        </Option>
      ))}
    </Select>
  );
}

const CONTROL = `flex h-42 w-full items-center justify-between gap-6 rounded-xl px-12 text-sm text-main outline-none docs-field disabled:opacity-40 ${FIELD_FILL} ${FIELD_FILL_HOVER}`;

export function FontField({label, value, onChange, disabled}: {label: ReactNode; value: string; onChange: (name: string) => void; disabled?: boolean}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col gap-4">
      <span className="text-sm">{label}</span>
      <DialogTrigger type="popover" placement="bottom-start" offset={4} isOpen={open} onOpenChange={setOpen} onClose={() => setOpen(false)}>
        <button type="button" disabled={disabled} className={CONTROL} onClick={() => setOpen(current => !current)}>
          <span className="truncate">{value || <span className="text-muted">-</span>}</span>
          <ChevronDownIcon size="xs" className="flex-shrink-0 text-muted" />
        </button>
        <OfficePopoverSurface width={316}>
          <FontList
            value={value}
            height={280}
            onPick={choice => {
              setOpen(false);
              onChange(choice.name);
            }}
          />
        </OfficePopoverSurface>
      </DialogTrigger>
    </div>
  );
}

export function ColorField({
  label,
  value,
  onChange,
  allowAuto,
  autoActive,
  onAuto,
  allowNone,
  noneActive,
  onNone,
  noneLabel = <Trans message="No fill" />,
  disabled,
}: {
  label: ReactNode;
  value: string | null;
  onChange: (spec: ColorSpec) => void;
  allowAuto?: boolean;
  autoActive?: boolean;
  onAuto?: () => void;
  allowNone?: boolean;
  noneActive?: boolean;
  onNone?: () => void;
  noneLabel?: ReactNode;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col gap-4">
      <span className="text-sm">{label}</span>
      <DialogTrigger type="popover" placement="bottom-start" offset={4} isOpen={open} onOpenChange={setOpen} onClose={() => setOpen(false)}>
        <button type="button" disabled={disabled} className={CONTROL} onClick={() => setOpen(current => !current)}>
          <span className="flex min-w-0 items-center gap-8">
            <span
              aria-hidden
              className={clsx('h-16 w-16 flex-shrink-0 rounded-md border border-divider', !value && 'bg-paper')}
              style={value ? {backgroundColor: `#${value}`} : undefined}
            />
            <span className="truncate">{autoActive ? <Trans message="Automatic" /> : noneActive ? noneLabel : value ? `#${value}` : ''}</span>
          </span>
          <ChevronDownIcon size="xs" className="flex-shrink-0 text-muted" />
        </button>
        <OfficePopoverSurface>
          <ColorPicker
            value={value}
            empty={[
              ...(allowAuto ? [{kind: 'auto' as const, label: <Trans message="Automatic" />, active: autoActive, onPick: () => onAuto?.()}] : []),
              ...(allowNone ? [{kind: 'none' as const, label: noneLabel, active: noneActive, onPick: () => onNone?.()}] : []),
            ]}
            onChange={hex => onChange(specFromHex(hex))}
            onDone={() => setOpen(false)}
          />
        </OfficePopoverSurface>
      </DialogTrigger>
    </div>
  );
}

export function Fieldset({title, children}: {title: ReactNode; children: ReactNode}) {
  return (
    <section className="flex flex-col gap-10">
      <h3 className="text-sm font-medium text-main">{title}</h3>
      {children}
    </section>
  );
}
