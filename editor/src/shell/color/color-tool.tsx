import {ReactNode} from 'react';
import {ToolDropdown} from '../toolbar/toolbar-kit';
import {ColorBar} from './color-swatch';
import {ColorPicker} from './color-picker';

export function ColorTool({
  label,
  glyph,
  value,
  emptyLabel,
  disabled,
  name,
  onPick,
}: {
  label: ReactNode;
  glyph: ReactNode;
  value: string | null | undefined;
  emptyLabel?: ReactNode;
  disabled?: boolean;
  name?: string;
  onPick: (color: string | null) => void;
}) {
  return (
    <ToolDropdown
      label={label}
      name={name}
      disabled={disabled}
      triggerClassName="flex-col !gap-[2px]"
      caret={false}
      trigger={
        <>
          {glyph}
          <ColorBar color={value ?? null} />
        </>
      }
    >
      {close => (
        <ColorPicker
          value={value ?? null}
          title={label}
          empty={emptyLabel ? [{kind: 'none', label: emptyLabel, active: value === null, onPick: () => onPick(null)}] : undefined}
          onChange={onPick}
          onDone={close}
        />
      )}
    </ToolDropdown>
  );
}
