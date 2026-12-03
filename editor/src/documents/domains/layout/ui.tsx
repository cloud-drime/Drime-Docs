import {ReactNode, useEffect, useState} from 'react';
import {Trans} from '../../../i18n';
import {Button, DialogFooter, Radio, TextField, useDialogContext} from '../../../ui';
import {ChevronDownIcon, ChevronUpIcon} from '@drime-docs/icons';
import {useDocumentUnit, useUnitLabel} from './units';

interface NumberFieldProps {
  label?: ReactNode;
  value: number | null;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  autoText?: string;
  suffix?: string;
  decimals?: number;
  disabled?: boolean;
  className?: string;
}

export function NumberField({label, value, onChange, min = 0, max = Infinity, step = 1, autoText, suffix, decimals = 2, disabled, className}: NumberFieldProps) {
  const display = (v: number | null) => {
    if (v === null) return '';
    if (autoText && v < 0) return autoText;
    return String(parseFloat(v.toFixed(decimals)));
  };
  const [draft, setDraft] = useState(display(value));

  useEffect(() => {
    setDraft(display(value));
  }, [value, autoText, decimals]);

  const clamp = (v: number) => Math.min(max, Math.max(min, v));

  const commit = () => {
    const text = draft.trim();
    if (autoText && (text === '' || text === autoText)) {
      onChange(-1);
      return;
    }
    const parsed = parseFloat(text.replace(',', '.'));
    if (Number.isNaN(parsed)) {
      setDraft(display(value));
    } else if (autoText && parsed < min) {
      onChange(-1);
    } else {
      const next = clamp(parseFloat(parsed.toFixed(decimals)));
      onChange(next);
      setDraft(display(next));
    }
  };

  const stepBy = (delta: number) => {
    const current = value === null || (autoText && value < 0) ? min : value;
    if (autoText && value !== null && value < 0 && delta > 0) {
      onChange(min);
      return;
    }
    const next = parseFloat((current + delta).toFixed(decimals));
    if (autoText && next < min) {
      onChange(-1);
    } else {
      onChange(clamp(next));
    }
  };

  return (
    <TextField
      className={className}
      label={label}
      value={draft}
      disabled={disabled}
      inputMode="decimal"
      autoComplete="off"
      endAdornment={
        <span className="flex items-center gap-4 pr-8">
          {suffix && <span className="text-xs text-muted">{suffix}</span>}
          <span className="flex flex-col">
            <button
              type="button"
              tabIndex={-1}
              disabled={disabled}
              aria-hidden="true"
              className="flex h-16 w-16 items-center justify-center rounded-[4px] text-muted enabled:hover:bg-hover enabled:hover:text-main disabled:opacity-40"
              onMouseDown={event => event.preventDefault()}
              onClick={() => stepBy(step)}
            >
              <ChevronUpIcon size={12} />
            </button>
            <button
              type="button"
              tabIndex={-1}
              disabled={disabled}
              aria-hidden="true"
              className="flex h-16 w-16 items-center justify-center rounded-[4px] text-muted enabled:hover:bg-hover enabled:hover:text-main disabled:opacity-40"
              onMouseDown={event => event.preventDefault()}
              onClick={() => stepBy(-step)}
            >
              <ChevronDownIcon size={12} />
            </button>
          </span>
        </span>
      }
      onChange={event => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={event => {
        if (event.key === 'Enter') {
          commit();
        } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
          event.preventDefault();
          stepBy((event.key === 'ArrowUp' ? step : -step) * (event.shiftKey ? 10 : 1));
        }
      }}
    />
  );
}

export function LengthField(props: Omit<NumberFieldProps, 'suffix' | 'step'> & {step?: number}) {
  const unit = useDocumentUnit();
  const suffix = useUnitLabel(unit);
  return <NumberField {...props} suffix={suffix} step={props.step ?? (unit === 'pt' ? 1 : 0.1)} />;
}

export function Choice({
  checked,
  onSelect,
  disabled,
  children,
  name,
}: {
  checked: boolean;
  onSelect: () => void;
  disabled?: boolean;
  children: ReactNode;
  name: string;
}) {
  return (
    <Radio size="sm" name={name} checked={checked} disabled={disabled} onChange={onSelect}>
      {children}
    </Radio>
  );
}

export function SectionTitle({children}: {children: ReactNode}) {
  return <div className="text-sm font-semibold text-main">{children}</div>;
}

export function DialogActions({onConfirm, disabled, confirmLabel}: {onConfirm: () => void; disabled?: boolean; confirmLabel?: ReactNode}) {
  const {close} = useDialogContext();
  return (
    <DialogFooter>
      <Button variant="text" onClick={() => close()}>
        <Trans message="Cancel" />
      </Button>
      <Button variant="flat" color="primary" disabled={disabled} onClick={onConfirm}>
        {confirmLabel ?? <Trans message="OK" />}
      </Button>
    </DialogFooter>
  );
}

export function ErrorLine({children}: {children: ReactNode}) {
  return <div className="text-xs text-danger">{children}</div>;
}
