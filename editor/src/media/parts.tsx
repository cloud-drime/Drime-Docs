import {ReactNode, useRef, useState} from 'react';
import clsx from 'clsx';
import {type MessageDescriptor, Trans, useTrans} from '../i18n';
import {DialogTrigger, Slider, Tooltip} from '../ui';
import {NumberField} from '../shell/number-field';
import {ColorPicker} from '../shell/color/color-picker';
import {OfficePopoverSurface} from '../shell/toolbar/office-popover-surface';

export function LinePreview({width, pattern, round}: {width: number; pattern?: string; round?: boolean}) {
  return (
    <svg width="88" height="12" viewBox="0 0 88 12" aria-hidden className="flex-shrink-0">
      <line x1="2" y1="6" x2="86" y2="6" stroke="currentColor" strokeWidth={width} strokeDasharray={pattern} strokeLinecap={round ? 'round' : 'butt'} />
    </svg>
  );
}

export function Section({title, children, className}: {title?: ReactNode; children: ReactNode; className?: string}) {
  return (
    <section className={clsx('flex flex-col gap-10', className)}>
      {title && <h3 className="text-[13px] font-semibold text-main">{title}</h3>}
      {children}
    </section>
  );
}

export function FieldRow({label, children}: {label: ReactNode; children: ReactNode}) {
  return (
    <div className="flex min-h-42 items-center justify-between gap-8 text-sm">
      <span className="min-w-0 truncate text-main">{label}</span>
      <div className="flex flex-shrink-0 items-center gap-4">{children}</div>
    </div>
  );
}

export function NumField({
  label,
  ariaLabel,
  value,
  onChange,
  unit,
  min,
  max,
  step = 0.1,
  decimals = 2,
  disabled,
  width = 'w-[96px]',
}: {
  label?: ReactNode;
  ariaLabel?: string;
  value: number;
  onChange: (value: number) => void;
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
  decimals?: number;
  disabled?: boolean;
  width?: string;
}) {
  return (
    <NumberField
      label={label}
      ariaLabel={ariaLabel}
      value={value}
      onChange={onChange}
      suffix={unit}
      min={min}
      max={max}
      step={step}
      decimals={decimals}
      disabled={disabled}
      size="md"
      className={width}
    />
  );
}

export function IconAction({
  label,
  onClick,
  active,
  disabled,
  children,
  dataCommand,
}: {
  label: MessageDescriptor;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  children: ReactNode;
  dataCommand?: string;
}) {
  const {trans} = useTrans();
  return (
    <Tooltip label={<Trans {...label} />} placement="bottom">
      <button
        type="button"
        aria-label={trans(label)}
        aria-pressed={active}
        disabled={disabled}
        data-command={dataCommand}
        className={clsx(
          'docs-press flex h-34 w-34 flex-shrink-0 items-center justify-center rounded-lg text-main outline-none',
          'disabled:pointer-events-none disabled:opacity-40 focus-visible:bg-hover',
          active ? 'bg-selected' : 'hover:bg-hover',
        )}
        onClick={onClick}
      >
        {children}
      </button>
    </Tooltip>
  );
}

export function TextAction({children, onClick, disabled, active}: {children: ReactNode; onClick: () => void; disabled?: boolean; active?: boolean}) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={active}
      className={clsx(
        'docs-press flex h-34 min-w-0 flex-auto items-center justify-center gap-6 rounded-lg px-10 text-sm text-main outline-none',
        'disabled:pointer-events-none disabled:opacity-40 focus-visible:bg-hover',
        active ? 'bg-selected' : 'bg-chip hover:bg-hover',
      )}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

export function ColorField({
  value,
  onChange,
  label,
  allowNull,
  nullLabel,
  onPickNull,
  disabled,
}: {
  value: string | null;
  onChange: (hex: string) => void;
  label: MessageDescriptor;
  allowNull?: boolean;
  nullLabel?: string;
  onPickNull?: () => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const {trans} = useTrans();
  const triggerRef = useRef<HTMLButtonElement>(null);
  return (
    <DialogTrigger type="popover" placement="bottom-end" offset={6} isOpen={open} onOpenChange={setOpen} triggerRef={triggerRef} moveFocusToDialog={false}>
      {/* Tooltip replaces its child's ref, so the trigger ref is set on the Tooltip. */}
      <Tooltip ref={triggerRef} label={<Trans {...label} />} placement="bottom" isDisabled={open}>
        <button
          type="button"
          aria-label={trans(label)}
          aria-expanded={open}
          disabled={disabled}
          className={clsx(
            'docs-press flex h-34 w-34 flex-shrink-0 items-center justify-center rounded-lg outline-none focus-visible:bg-hover disabled:pointer-events-none disabled:opacity-40',
            open ? 'bg-hover' : 'hover:bg-hover',
          )}
          onClick={() => setOpen(current => !current)}
        >
          <span
            className="h-20 w-20 rounded-lg shadow-[inset_0_0_0_1px_rgb(0_0_0/0.12)]"
            style={{
              background:
                value ??
                'linear-gradient(135deg, transparent 46%, rgb(var(--docs-danger)) 46%, rgb(var(--docs-danger)) 54%, transparent 54%)',
            }}
          />
        </button>
      </Tooltip>
      <OfficePopoverSurface>
        <ColorPicker
          value={value}
          empty={allowNull ? [{kind: 'none', label: <Trans message={nullLabel ?? 'No fill'} />, active: value === null, onPick: () => onPickNull?.()}] : undefined}
          onChange={onChange}
          onDone={() => setOpen(false)}
        />
      </OfficePopoverSurface>
    </DialogTrigger>
  );
}

export function SliderField({
  label,
  value,
  min = 0,
  max = 100,
  step = 1,
  unit = '',
  disabled,
  onLive,
  onDone,
}: {
  label: MessageDescriptor;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  disabled?: boolean;
  onLive?: (value: number) => void;
  onDone: (value: number) => void;
}) {
  const {trans} = useTrans();
  return (
    <Slider
      size="sm"
      label={<Trans {...label} />}
      aria-label={trans(label)}
      value={value}
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      formatValue={current => `${current}${unit}`}
      onChange={onLive}
      onChangeEnd={onDone}
    />
  );
}

export function PercentSlider({
  label,
  value,
  onLive,
  onDone,
  disabled,
}: {
  label: MessageDescriptor;
  value: number;
  onLive?: (value: number) => void;
  onDone: (value: number) => void;
  disabled?: boolean;
}) {
  return <SliderField label={label} value={value} unit="%" disabled={disabled} onLive={onLive} onDone={onDone} />;
}

export function GalleryTile({
  label,
  onClick,
  active,
  disabled,
  children,
  size = 32,
  dataValue,
}: {
  label: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  children: ReactNode;
  size?: number;
  dataValue?: string | number;
}) {
  return (
    <Tooltip label={label} placement="bottom">
      <button
        type="button"
        aria-label={label}
        role="menuitem"
        disabled={disabled}
        data-value={dataValue}
        className={clsx(
          'docs-press flex flex-shrink-0 items-center justify-center rounded-lg text-main outline-none',
          'disabled:pointer-events-none disabled:opacity-40 focus-visible:bg-hover',
          active ? 'bg-selected' : 'hover:bg-hover',
        )}
        style={{width: size, height: size}}
        onClick={onClick}
      >
        {children}
      </button>
    </Tooltip>
  );
}
