import {KeyboardEvent, ReactNode, useEffect, useState} from 'react';
import clsx from 'clsx';
import {type FieldSize, TextField} from '../ui';

interface NumberFieldProps {
  label?: ReactNode;
  ariaLabel?: string;
  value: number;
  onChange: (value: number) => void;
  suffix?: string;
  min?: number;
  max?: number;
  step?: number;
  decimals?: number;
  disabled?: boolean;
  size?: FieldSize;
  className?: string;
  align?: 'left' | 'right';
}

export function NumberField({
  label,
  ariaLabel,
  value,
  onChange,
  suffix,
  min,
  max,
  step = 1,
  decimals = 0,
  disabled,
  size = 'md',
  className,
  align = 'left',
}: NumberFieldProps) {
  const shown = Number.isFinite(value) ? Number(value.toFixed(decimals)) : 0;
  const [draft, setDraft] = useState(String(shown));
  useEffect(() => setDraft(String(shown)), [shown]);

  const clamp = (n: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n));

  const commit = () => {
    const n = Number(draft.replace(',', '.'));
    if (!Number.isFinite(n) || draft.trim() === '') return setDraft(String(shown));
    const next = clamp(Number(n.toFixed(decimals)));
    if (next !== shown) onChange(next);
    setDraft(String(next));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    event.stopPropagation();
    if (event.key === 'Enter') {
      commit();
      event.currentTarget.blur();
    } else if (event.key === 'Escape') {
      setDraft(String(shown));
      event.currentTarget.blur();
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      const delta = (event.key === 'ArrowUp' ? 1 : -1) * step * (event.shiftKey ? 10 : 1);
      onChange(clamp(Number((shown + delta).toFixed(decimals))));
    }
  };

  return (
    <TextField
      size={size}
      label={label}
      aria-label={ariaLabel}
      value={draft}
      disabled={disabled}
      inputMode="decimal"
      className={clsx('min-w-0', className)}
      inputClassName={clsx(align === 'right' && 'text-right', '!px-10', suffix && '!pr-34')}
      endAdornment={suffix ? <span className="text-[11px] text-muted">{suffix}</span> : undefined}
      onChange={event => setDraft(event.target.value)}
      onBlur={commit}
      onFocus={event => event.currentTarget.select()}
      onKeyDown={onKeyDown}
    />
  );
}
