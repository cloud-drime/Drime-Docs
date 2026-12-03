import React, {ReactNode} from 'react';
import clsx from 'clsx';
import {PlusIcon, SwatchCheckIcon} from '@drime-docs/icons';
import {message, Trans, useTrans} from '../../i18n';
import {Tooltip} from '../../ui';
import {CHECKER, HAIRLINE, isLightColor, SWATCH_SIZE} from './palettes';

const keepFocus = (event: React.MouseEvent) => event.preventDefault();

const ROUND_FOCUS = 'outline-none focus-visible:ring-2 focus-visible:ring-text-main focus-visible:ring-offset-2 focus-visible:ring-offset-paper';

export function ColorSwatch({
  color,
  active,
  onPick,
  size = SWATCH_SIZE,
  tabIndex,
}: {
  color: string;
  active?: boolean;
  onPick: () => void;
  size?: number;
  tabIndex?: number;
}) {
  const name = color.toUpperCase();
  return (
    <Tooltip label={name} delay={1000}>
      <button
        type="button"
        aria-label={name}
        aria-pressed={!!active}
        data-color={color}
        tabIndex={tabIndex}
        onMouseDown={keepFocus}
        onClick={onPick}
        className={clsx('group/sw relative flex flex-shrink-0 items-center justify-center rounded-full', ROUND_FOCUS)}
        style={{width: size, height: size}}
      >
        <span
          aria-hidden
          className={clsx(
            'pointer-events-none absolute inset-0 rounded-full border-2 transition-colors duration-150',
            active ? 'border-text-main' : 'border-transparent group-hover/sw:border-[#c3c8cf] dark:group-hover/sw:border-white/40',
          )}
        />
        <span
          aria-hidden
          className={clsx('pointer-events-none rounded-full transition-transform duration-150 ease-out', active ? 'scale-[0.7]' : 'group-hover/sw:scale-[0.7]')}
          style={{width: size, height: size, background: color, boxShadow: HAIRLINE}}
        />
      </button>
    </Tooltip>
  );
}

export function CustomColorChip({onPick, size = SWATCH_SIZE}: {onPick: () => void; size?: number}) {
  const {trans} = useTrans();
  return (
    <Tooltip label={<Trans message="Custom color" />} delay={600}>
      <button
        type="button"
        aria-label={trans(message('Custom color'))}
        aria-haspopup="dialog"
        data-color-custom=""
        onMouseDown={keepFocus}
        onClick={onPick}
        className={clsx('docs-press flex flex-shrink-0 items-center justify-center rounded-full text-main transition-colors hover:bg-hover', ROUND_FOCUS)}
        style={{width: size, height: size, boxShadow: HAIRLINE}}
      >
        <PlusIcon size={Math.round(size * 0.6)} />
      </button>
    </Tooltip>
  );
}

export function EmptyChip({kind, label, active, onPick}: {kind: 'auto' | 'none'; label: ReactNode; active?: boolean; onPick: () => void}) {
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={!!active}
      data-color-empty={kind}
      onMouseDown={keepFocus}
      onClick={onPick}
      className={clsx(
        'docs-press flex h-34 min-w-0 items-center gap-8 rounded-[10px] px-8 text-left text-sm text-main outline-none focus-visible:bg-hover',
        active ? 'bg-selected' : 'hover:bg-hover',
      )}
    >
      <span
        aria-hidden
        className="flex h-20 w-20 flex-shrink-0 items-center justify-center rounded-full"
        style={
          kind === 'auto'
            ? {background: '#000000', boxShadow: HAIRLINE}
            : {backgroundImage: CHECKER, backgroundSize: '8px 8px', boxShadow: HAIRLINE}
        }
      >
        {active && <SwatchCheckIcon size={12} className={kind === 'auto' ? 'text-white' : 'text-black/75'} />}
      </span>
      <span className="min-w-0 flex-auto truncate">{label}</span>
    </button>
  );
}

export function ColorBar({color, width = 16}: {color: string | null; width?: number}) {
  return (
    <span
      aria-hidden
      className="block h-[4px] rounded-full"
      style={{
        width,
        ...(color ? {backgroundColor: color} : {backgroundImage: CHECKER, backgroundSize: '4px 4px'}),
        boxShadow: !color || isLightColor(color) ? 'inset 0 0 0 1px rgb(0 0 0 / 0.18)' : undefined,
      }}
    />
  );
}
