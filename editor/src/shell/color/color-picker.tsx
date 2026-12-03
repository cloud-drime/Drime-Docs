import {KeyboardEvent, ReactNode} from 'react';
import {message, useTrans} from '../../i18n';
import {ColorSwatch, CustomColorChip, EmptyChip} from './color-swatch';
import {pickCustomColor} from './custom-color-dialog';
import {PALETTE_COLUMNS, SWATCH_GAP, SWATCH_SIZE, SWATCHES, toHex} from './palettes';
import {rememberColor, useRecentColors} from './recent-colors';

export interface ColorEmptyOption {
  kind: 'auto' | 'none';
  label: ReactNode;
  active?: boolean;
  onPick: () => void;
}

interface ColorPickerProps {
  value: string | null | undefined;
  onChange: (hex: string) => void;
  onDone?: () => void;
  empty?: ColorEmptyOption[];
  title?: ReactNode;
}

const GRID_WIDTH = PALETTE_COLUMNS * SWATCH_SIZE + (PALETTE_COLUMNS - 1) * SWATCH_GAP;
const PADDING = 10;
const MOVES: Record<string, number> = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -PALETTE_COLUMNS, ArrowDown: PALETTE_COLUMNS};

function Divider() {
  return <div role="separator" className="h-px flex-shrink-0 bg-divider" />;
}

function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
  const delta = MOVES[event.key];
  if (delta === undefined) return;
  const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button[data-color]'));
  const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
  if (index < 0) return;
  event.preventDefault();
  buttons[(index + delta + buttons.length) % buttons.length].focus();
}

export function ColorPicker({value, onChange, onDone, empty, title}: ColorPickerProps) {
  const {trans} = useTrans();
  const recents = useRecentColors();
  const current = empty?.some(option => option.active) ? null : toHex(value);
  const foreign = current && !SWATCHES.includes(current) && !recents.includes(current) ? current : null;
  const customs = (foreign ? [foreign, ...recents] : recents).slice(0, PALETTE_COLUMNS - 1);
  const focusable = Math.max(0, SWATCHES.indexOf(current ?? ''));

  const pick = (hex: string) => {
    rememberColor(hex);
    onChange(hex);
    onDone?.();
  };

  const pickCustom = async () => {
    onDone?.();
    const hex = await pickCustomColor({title, initial: current ?? recents[0] ?? '#000000'});
    if (hex) {
      rememberColor(hex);
      onChange(hex);
    }
    onDone?.();
  };

  return (
    <div data-docs-color-picker="" className="flex flex-col gap-8" style={{width: GRID_WIDTH + PADDING * 2, padding: PADDING}}>
      {!!empty?.length && (
        <>
          <div className="flex flex-col gap-2" role="group">
            {empty.map(option => (
              <EmptyChip
                key={option.kind}
                kind={option.kind}
                label={option.label}
                active={option.active}
                onPick={() => {
                  option.onPick();
                  onDone?.();
                }}
              />
            ))}
          </div>
          <Divider />
        </>
      )}
      <div
        role="group"
        aria-label={trans(message('Colors'))}
        className="grid"
        style={{gridTemplateColumns: `repeat(${PALETTE_COLUMNS}, ${SWATCH_SIZE}px)`, gap: SWATCH_GAP}}
        onKeyDown={moveFocus}
      >
        {SWATCHES.map((hex, index) => (
          <ColorSwatch key={hex} color={hex} active={hex === current} tabIndex={index === focusable ? 0 : -1} onPick={() => pick(hex)} />
        ))}
      </div>
      <Divider />
      <div className="flex" role="group" aria-label={trans(message('Custom colors'))} style={{gap: SWATCH_GAP}}>
        <CustomColorChip onPick={() => void pickCustom()} />
        {customs.map(hex => (
          <ColorSwatch key={hex} color={hex} active={hex === current} onPick={() => pick(hex)} />
        ))}
      </div>
    </div>
  );
}
