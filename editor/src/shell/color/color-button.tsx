import {ReactNode, useRef, useState} from 'react';
import clsx from 'clsx';
import {DialogTrigger, Tooltip} from '../../ui';
import {OfficePopoverSurface} from '../toolbar/office-popover-surface';
import {ColorEmptyOption, ColorPicker} from './color-picker';
import {HAIRLINE, toHex} from './palettes';

export function ColorButton({
  value,
  onChange,
  label,
  labelledBy,
  empty,
  disabled,
}: {
  value: string | null;
  onChange: (hex: string) => void;
  label: ReactNode;
  labelledBy?: string;
  empty?: ColorEmptyOption[];
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  const hex = toHex(value);
  return (
    <DialogTrigger type="popover" placement="bottom-end" offset={6} isOpen={open} onOpenChange={setOpen} triggerRef={anchor} moveFocusToDialog={false}>
      <Tooltip ref={anchor} label={label} placement="bottom" isDisabled={open}>
        <button
          type="button"
          aria-label={typeof label === 'string' ? label : undefined}
          aria-labelledby={labelledBy}
          aria-expanded={open}
          disabled={disabled}
          className={clsx(
            'docs-press flex h-34 w-34 flex-shrink-0 items-center justify-center rounded-[10px] outline-none focus-visible:bg-hover disabled:pointer-events-none disabled:opacity-40',
            open ? 'bg-hover' : 'hover:bg-hover',
          )}
        >
          <span
            aria-hidden
            className="h-20 w-20 rounded-full"
            style={{boxShadow: HAIRLINE, background: hex ?? undefined}}
          />
        </button>
      </Tooltip>
      <OfficePopoverSurface>
        <ColorPicker value={hex} title={label} empty={empty} onChange={onChange} onDone={() => setOpen(false)} />
      </OfficePopoverSurface>
    </DialogTrigger>
  );
}
