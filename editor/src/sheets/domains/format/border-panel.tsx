import {type MouseEvent, useState} from 'react';
import clsx from 'clsx';
import {CaretRightIcon} from '@drime-docs/icons';
import {message, type MessageDescriptor, Trans, useTrans} from '../../../i18n';
import {MENU_DIVIDER_SPACING, MENU_ROW_RADIUS, Tooltip} from '../../../ui';
import {ColorPicker} from '../../../shell/color/color-picker';
import {BORDER_PRESETS, type BorderPreset} from './cell-tools';

export const BORDER_STYLES: {id: string; label: MessageDescriptor; width: number; dash?: string}[] = [
  {id: 'Thin', label: message('Thin'), width: 1},
  {id: 'Hair', label: message('Hair'), width: 1, dash: '1 2'},
  {id: 'Dotted', label: message('Dotted'), width: 1, dash: '2 2'},
  {id: 'Dashed', label: message('Dashed'), width: 1, dash: '5 3'},
  {id: 'DashDot', label: message('Dash dot'), width: 1, dash: '6 2 2 2'},
  {id: 'DashDotDot', label: message('Dash dot dot'), width: 1, dash: '6 2 2 2 2 2'},
  {id: 'Medium', label: message('Medium'), width: 2},
  {id: 'MediumDashed', label: message('Medium dashed'), width: 2, dash: '6 3'},
  {id: 'MediumDashDot', label: message('Medium dash dot'), width: 2, dash: '7 3 2 3'},
  {id: 'MediumDashDotDot', label: message('Medium dash dot dot'), width: 2, dash: '7 3 2 3 2 3'},
  {id: 'Thick', label: message('Thick'), width: 3},
  {id: 'Double', label: message('Double'), width: 1},
];

export function LineSample({style, color = 'currentColor', width = 96}: {style: string; color?: string; width?: number}) {
  const spec = BORDER_STYLES.find(item => item.id === style) ?? BORDER_STYLES[0];
  return (
    <svg width={width} height={12} viewBox={`0 0 ${width} 12`} aria-hidden className="flex-shrink-0">
      {spec.id === 'Double' ? (
        <path d={`M2 4.5H${width - 2}M2 7.5H${width - 2}`} stroke={color} strokeWidth={1} />
      ) : (
        <path d={`M2 6H${width - 2}`} stroke={color} strokeWidth={spec.width} strokeDasharray={spec.dash} />
      )}
    </svg>
  );
}

const keepFocus = (event: MouseEvent) => event.preventDefault();

const GRID_BUTTON = 'docs-press flex h-32 w-32 items-center justify-center rounded-[10px] text-main outline-none hover:bg-hover focus-visible:bg-hover';

export function BorderPanel({
  style,
  color,
  onStyle,
  onColor,
  onPick,
}: {
  style: string;
  color: string | null;
  onStyle: (style: string) => void;
  onColor: (color: string | null) => void;
  onPick: (preset: BorderPreset) => void;
}) {
  const {trans} = useTrans();
  const [view, setView] = useState<'grid' | 'style' | 'color'>('grid');
  if (view === 'color') {
    return (
      <ColorPicker
        value={color}
        empty={[{kind: 'auto', label: <Trans message="Automatic" />, active: color === null, onPick: () => onColor(null)}]}
        onChange={hex => onColor(hex)}
        onDone={() => setView('grid')}
      />
    );
  }
  if (view === 'style') {
    return (
      <div role="listbox" aria-label={trans(message('Line style'))} className="flex w-[188px] flex-col">
        {BORDER_STYLES.map(item => (
          <button
            key={item.id}
            type="button"
            role="option"
            aria-selected={item.id === style}
            data-border-style={item.id}
            className={clsx('flex h-32 items-center px-10 text-main outline-none', MENU_ROW_RADIUS, item.id === style ? 'bg-selected' : 'hover:bg-hover')}
            onMouseDown={keepFocus}
            onClick={() => {
              onStyle(item.id);
              setView('grid');
            }}
          >
            <LineSample style={item.id} />
          </button>
        ))}
      </div>
    );
  }
  return (
    <div className="flex flex-col">
      <div className="flex flex-col gap-2 p-2">
        {BORDER_PRESETS.map((row, index) => (
          <div key={index} className="flex gap-2">
            {row.map(item => (
              <Tooltip key={item.id} label={<Trans {...item.label} />} placement="bottom">
                <button type="button" aria-label={trans(item.label)} data-border={item.id} className={GRID_BUTTON} onMouseDown={keepFocus} onClick={() => onPick(item.id)}>
                  {item.icon}
                </button>
              </Tooltip>
            ))}
          </div>
        ))}
      </div>
      <div role="separator" className={clsx('-mx-5 border-t border-divider', MENU_DIVIDER_SPACING)} />
      <button type="button" data-border-view="style" className={clsx('flex h-36 items-center gap-10 px-10 text-sm text-main outline-none hover:bg-hover', MENU_ROW_RADIUS)} onMouseDown={keepFocus} onClick={() => setView('style')}>
        <span className="flex-auto text-left">
          <Trans message="Line style" />
        </span>
        <LineSample style={style} width={48} />
        <CaretRightIcon size="sm" className="text-muted" />
      </button>
      <button type="button" data-border-view="color" className={clsx('flex h-36 items-center gap-10 px-10 text-sm text-main outline-none hover:bg-hover', MENU_ROW_RADIUS)} onMouseDown={keepFocus} onClick={() => setView('color')}>
        <span className="flex-auto text-left">
          <Trans message="Border color" />
        </span>
        <span className="h-16 w-16 rounded-full" style={{background: color ?? '#000000', boxShadow: 'inset 0 0 0 1px rgb(0 0 0 / 0.14)'}} />
        <CaretRightIcon size="sm" className="text-muted" />
      </button>
    </div>
  );
}
