import {ReactNode} from 'react';
import clsx from 'clsx';
import {message, MessageDescriptor, Trans, useTrans} from '../../../i18n';
import {MENU_ROW_RADIUS, Tooltip} from '../../../ui';
import {useCommand} from '../../../commands/command-context';
import {useEngineValue} from '../../../engine/engine-context';
import {TOC_CARET_EVENT, TocCaret, TocPreset} from './asc';

const PRESETS: {id: TocPreset; label: MessageDescriptor}[] = [
  {id: 'numbers', label: message('Page numbers')},
  {id: 'dots', label: message('Dotted leaders')},
  {id: 'links', label: message('Links')},
];

const TILE_WIDTH = 84;
const TILE_HEIGHT = 96;
const GAP = 6;

const PAGE = {width: 64, height: 76, left: 4, right: 60, indent: 7, top: 9, step: 11.5, bar: 3};
const NUMBER = {width: 6, gap: 6};
const LEADER = {end: 34, step: 3.2, radius: 0.7};
const LINK_INK = '#3b82f6';

const ROWS: {level: 0 | 1; length: number}[] = [
  {level: 0, length: 0.92},
  {level: 1, length: 0.7},
  {level: 1, length: 0.84},
  {level: 0, length: 0.76},
  {level: 1, length: 0.62},
  {level: 0, length: 0.88},
];

const numberStart = PAGE.right - NUMBER.width;

function Bar({x, y, width, fill, opacity}: {x: number; y: number; width: number; fill: string; opacity: number}) {
  return <rect x={x} y={y - PAGE.bar / 2} width={width} height={PAGE.bar} rx={PAGE.bar / 2} fill={fill} opacity={opacity} />;
}

function TocGlyph({preset}: {preset: TocPreset}) {
  const rows: ReactNode[] = ROWS.map(({level, length}, index) => {
    const y = PAGE.top + index * PAGE.step;
    const x = PAGE.left + level * PAGE.indent;
    const heading = level === 0;
    if (preset === 'links') {
      return <Bar key={index} x={x} y={y} width={(PAGE.right - x) * length} fill={LINK_INK} opacity={heading ? 0.9 : 0.6} />;
    }
    const textEnd = preset === 'dots' ? LEADER.end : numberStart - NUMBER.gap;
    const width = (textEnd - x) * length;
    const leader: ReactNode[] = [];
    if (preset === 'dots') {
      for (let dot = x + width + 3; dot < numberStart - 2; dot += LEADER.step) {
        leader.push(<circle key={dot} cx={dot} cy={y} r={LEADER.radius} fill="currentColor" opacity={0.36} />);
      }
    }
    return (
      <g key={index}>
        <Bar x={x} y={y} width={width} fill="currentColor" opacity={heading ? 0.42 : 0.26} />
        {leader}
        <Bar x={numberStart} y={y} width={NUMBER.width} fill="currentColor" opacity={0.42} />
      </g>
    );
  });
  return (
    <svg viewBox={`0 0 ${PAGE.width} ${PAGE.height}`} width={PAGE.width} height={PAGE.height} aria-hidden="true" focusable="false" className="pointer-events-none">
      {rows}
    </svg>
  );
}

function TocTile({preset, label, checked, enabled, onPick}: {preset: TocPreset; label: MessageDescriptor; checked: boolean; enabled: boolean; onPick: () => void}) {
  const {trans} = useTrans();
  return (
    <Tooltip label={<Trans {...label} />} placement="bottom">
      <button
        type="button"
        role="menuitemradio"
        aria-checked={checked}
        aria-label={trans(label)}
        disabled={!enabled}
        data-toc-preset={preset}
        className={clsx(
          'flex items-center justify-center border text-main outline-none transition-colors focus-visible:bg-hover disabled:opacity-40',
          MENU_ROW_RADIUS,
          checked ? 'border-transparent bg-selected' : 'border-divider enabled:hover:bg-hover',
        )}
        style={{width: TILE_WIDTH, height: TILE_HEIGHT}}
        onClick={onPick}
      >
        <TocGlyph preset={preset} />
      </button>
    </Tooltip>
  );
}

export function TocStyleTiles({close}: {close: () => void}) {
  const {enabled, run} = useCommand('references.toc-insert');
  const active = useEngineValue(TOC_CARET_EVENT, args => (args[0] as TocCaret | null)?.preset ?? null, null);
  return (
    <div className="grid" data-toc-tiles style={{gridTemplateColumns: `repeat(${PRESETS.length}, ${TILE_WIDTH}px)`, gap: GAP}}>
      {PRESETS.map(preset => (
        <TocTile
          key={preset.id}
          preset={preset.id}
          label={preset.label}
          checked={active === preset.id}
          enabled={enabled}
          onPick={() => {
            close();
            run(preset.id);
          }}
        />
      ))}
    </div>
  );
}
