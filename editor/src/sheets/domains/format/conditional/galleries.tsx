import {type MouseEvent, ReactNode} from 'react';
import clsx from 'clsx';
import {message, type MessageDescriptor, Trans, useTrans} from '../../../../i18n';
import {Tooltip} from '../../../../ui';
import {useEngine} from '../../../../engine/engine-context';
import {useCfIcons, useCfPalette} from './cf-data';
import {useCanFormatCells} from '../state';

const TILE = 'docs-press flex items-center justify-center rounded-[10px] outline-none hover:bg-hover focus-visible:bg-hover disabled:opacity-40';
const keepFocus = (event: MouseEvent) => event.preventDefault();

function GalleryTile({label, onPick, children, className}: {label: MessageDescriptor; onPick: () => void; children: ReactNode; className?: string}) {
  const {trans} = useTrans();
  const enabled = useCanFormatCells();
  return (
    <Tooltip label={<Trans {...label} />} placement="bottom">
      <button type="button" aria-label={trans(label)} disabled={!enabled} className={clsx(TILE, className)} onMouseDown={keepFocus} onClick={onPick}>
        {children}
      </button>
    </Tooltip>
  );
}

function GroupLabel({children}: {children: ReactNode}) {
  return <div className="px-6 pb-4 pt-6 text-xs text-muted">{children}</div>;
}

export function DataBarGallery({close}: {close: () => void}) {
  const engine = useEngine();
  const palette = useCfPalette();
  const bars = palette?.bars ?? [];
  const rows = [bars.slice(0, 6), bars.slice(6, 12)];
  return (
    <div className="flex flex-col p-2" data-cf-gallery="data-bars">
      {rows.map((row, rowIndex) => (
        <div key={rowIndex}>
          <GroupLabel>{rowIndex === 0 ? <Trans message="Gradient fill" /> : <Trans message="Solid fill" />}</GroupLabel>
          <div className="flex gap-2">
            {row.map((bar, index) => {
              const preset = rowIndex * 6 + index;
              const fill = bar.gradient ? `linear-gradient(90deg, ${bar.color}, ${bar.color}22)` : bar.color;
              return (
                <GalleryTile
                  key={preset}
                  label={bar.gradient ? message('Gradient data bars') : message('Solid data bars')}
                  className="h-36 w-36"
                  onPick={() => {
                    close();
                    void engine.client.host('cellCfPreset', 'dataBar', preset);
                  }}
                >
                  <span className="flex w-24 flex-col gap-[3px]" data-preset={preset}>
                    {[100, 62, 34].map(width => (
                      <span key={width} className="block h-[5px] rounded-[2px]" style={{width: `${width}%`, background: fill, boxShadow: bar.border ? `inset 0 0 0 1px ${bar.border}` : undefined}} />
                    ))}
                  </span>
                </GalleryTile>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

const SCALE_LABELS = [
  message('Red, yellow, green'),
  message('Green, yellow, red'),
  message('Red, white, green'),
  message('Green, white, red'),
  message('Red, white, blue'),
  message('Blue, white, red'),
  message('Red to white'),
  message('White to red'),
  message('White to green'),
  message('Green to white'),
  message('Yellow to green'),
  message('Green to yellow'),
];

export function ColorScaleGallery({close}: {close: () => void}) {
  const engine = useEngine();
  const palette = useCfPalette();
  const scales = palette?.scales ?? [];
  return (
    <div className="grid grid-cols-4 gap-2 p-2" data-cf-gallery="color-scales">
      {scales.map((colors, preset) => (
        <GalleryTile
          key={preset}
          label={SCALE_LABELS[preset] ?? message('Color scale')}
          className="h-40 w-40"
          onPick={() => {
            close();
            void engine.client.host('cellCfPreset', 'colorScale', preset);
          }}
        >
          <span className="flex w-24 flex-col overflow-hidden rounded-[5px]" data-preset={preset} style={{boxShadow: 'inset 0 0 0 1px rgb(0 0 0 / 0.08)'}}>
            {[...colors].reverse().map((color, index) => (
              <span key={index} className="block h-[7px]" style={{background: color}} />
            ))}
          </span>
        </GalleryTile>
      ))}
    </div>
  );
}

const ICON_GROUPS: {label: MessageDescriptor; sets: number[]}[] = [
  {label: message('Directional'), sets: [0, 1, 17, 9, 8, 14, 13]},
  {label: message('Shapes'), sets: [6, 7, 3, 12, 11]},
  {label: message('Indicators'), sets: [4, 5, 2]},
  {label: message('Ratings'), sets: [18, 10, 15, 16, 19]},
];

export function IconSetGallery({close}: {close: () => void}) {
  const engine = useEngine();
  const icons = useCfIcons();
  if (!icons) return <div className="h-[200px] w-[240px]" />;
  return (
    <div className="flex w-[260px] flex-col p-2" data-cf-gallery="icon-sets">
      {ICON_GROUPS.map(group => (
        <div key={group.label.message}>
          <GroupLabel>
            <Trans {...group.label} />
          </GroupLabel>
          <div className="grid grid-cols-2 gap-2">
            {group.sets.map(set => (
              <GalleryTile
                key={set}
                label={message('Icon set')}
                className="h-32 justify-start gap-4 px-8"
                onPick={() => {
                  close();
                  void engine.client.host('cellCfPreset', 'icons', set);
                }}
              >
                {(icons.sets[set] ?? []).map(number => (
                  <img key={number} src={icons.images[number - 1]} alt="" className="h-16 w-16" />
                ))}
              </GalleryTile>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
