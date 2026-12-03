import {ReactNode} from 'react';
import {CheckIcon} from '@drime-docs/icons';
import {MENU_ROW} from './menu-rows';

export function OptionRow({
  label,
  icon,
  checked,
  disabled,
  onSelect,
  shortcut,
  dataValue,
}: {
  label: ReactNode;
  icon?: ReactNode;
  checked?: boolean;
  disabled?: boolean;
  onSelect: () => void;
  shortcut?: string;
  dataValue?: string;
}) {
  return (
    <button
      type="button"
      role={checked === undefined ? 'menuitem' : 'menuitemradio'}
      aria-checked={checked}
      disabled={disabled}
      data-value={dataValue}
      className={MENU_ROW}
      onClick={onSelect}
    >
      {icon !== undefined && (
        <span data-row-icon className="flex h-20 w-20 flex-shrink-0 items-center justify-center">
          {icon}
        </span>
      )}
      <span className="min-w-0 flex-auto truncate">{label}</span>
      {shortcut && <span className="pl-24 text-xs text-muted">{shortcut}</span>}
      {checked && <CheckIcon size="sm" className="flex-shrink-0" />}
    </button>
  );
}

export function MenuHeading({children}: {children: ReactNode}) {
  return <div className="px-10 pb-4 pt-8 text-xs text-muted">{children}</div>;
}
