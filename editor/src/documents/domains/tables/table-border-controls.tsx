import {ReactNode} from 'react';
import clsx from 'clsx';
import {message, Trans, useTrans} from '../../../i18n';
import {Tooltip} from '../../../ui';
import {type DiagramTarget, lineStyle, type Side, type TablePropertiesModel} from './table-properties-model';

export function IconAction({
  label,
  children,
  onClick,
  disabled,
  active,
  className,
}: {
  label: ReactNode;
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
  className?: string;
}) {
  return (
    <Tooltip label={label} placement="top">
      <button
        type="button"
        disabled={disabled}
        aria-pressed={active === undefined ? undefined : active}
        className={clsx(
          'docs-press flex h-34 w-34 items-center justify-center rounded-lg text-main outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:pointer-events-none disabled:opacity-40',
          active ? 'bg-selected' : 'hover:bg-hover',
          className,
        )}
        onClick={onClick}
      >
        {children}
      </button>
    </Tooltip>
  );
}

const SIZE = 200;
const INDETERMINATE = '#C8C8C8';

function DiagramLine({
  x1,
  y1,
  x2,
  y2,
  target,
  model,
  spacing,
  label,
  onToggle,
}: {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  target: DiagramTarget;
  model: TablePropertiesModel;
  spacing: boolean;
  label: string;
  onToggle: (target: DiagramTarget) => void;
}) {
  const line = model.diagramLine(target, spacing);
  const style = lineStyle(line);
  const auto = !!line?.Color?.Auto;
  const stroke = !style ? INDETERMINATE : auto ? '#000000' : style.color;
  const width = !style ? 4.5 : style.px;
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={label}
      className="cursor-pointer outline-none [&:focus-visible>line:first-child]:stroke-[rgba(0,0,0,0.12)]"
      onClick={() => onToggle(target)}
      onKeyDown={event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onToggle(target);
        }
      }}
    >
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="transparent" strokeWidth={14} />
      {width > 0 ? (
        <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={stroke} strokeWidth={width} />
      ) : (
        <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#C8C8C8" strokeWidth={1} strokeDasharray="4 4" />
      )}
    </g>
  );
}

export function BorderDiagram({model, spacing, onToggle}: {model: TablePropertiesModel; spacing: boolean; onToggle: (target: DiagramTarget) => void}) {
  const {trans} = useTrans();
  const rows = model.stylerRows;
  const columns = model.stylerColumns;
  const names: Record<Side, string> = {
    Left: trans(message('Left border')),
    Top: trans(message('Top border')),
    Right: trans(message('Right border')),
    Bottom: trans(message('Bottom border')),
    InsideH: trans(message('Inner horizontal border')),
    InsideV: trans(message('Inner vertical border')),
  };
  const common = {model, spacing, onToggle};

  if (!spacing) {
    const min = 16;
    const max = SIZE - 16;
    const span = max - min;
    const cellFill = model.allTable ? model.tableColor : model.cellColor;
    return (
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} width={SIZE} height={SIZE} className="flex-shrink-0 rounded-lg" role="group">
        <rect width={SIZE} height={SIZE} fill="#ffffff" />
        <rect x={min} y={min} width={span} height={span} fill={cellFill ?? '#ffffff'} />
        {columns > 1 && <DiagramLine {...common} x1={SIZE / 2} y1={min} x2={SIZE / 2} y2={max} target={{frame: 'cell', side: 'InsideV'}} label={names.InsideV} />}
        {rows > 1 && <DiagramLine {...common} x1={min} y1={SIZE / 2} x2={max} y2={SIZE / 2} target={{frame: 'cell', side: 'InsideH'}} label={names.InsideH} />}
        <DiagramLine {...common} x1={min} y1={min} x2={max} y2={min} target={{frame: 'cell', side: 'Top'}} label={names.Top} />
        <DiagramLine {...common} x1={max} y1={min} x2={max} y2={max} target={{frame: 'cell', side: 'Right'}} label={names.Right} />
        <DiagramLine {...common} x1={min} y1={max} x2={max} y2={max} target={{frame: 'cell', side: 'Bottom'}} label={names.Bottom} />
        <DiagramLine {...common} x1={min} y1={min} x2={min} y2={max} target={{frame: 'cell', side: 'Left'}} label={names.Left} />
      </svg>
    );
  }

  const frame = 8;
  const inset = 24;
  const gap = 18;
  const width = (SIZE - inset * 2 - gap * (columns - 1)) / columns;
  const height = (SIZE - inset * 2 - gap * (rows - 1)) / rows;
  const cells: ReactNode[] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const left = inset + column * (width + gap);
      const top = inset + row * (height + gap);
      const right = left + width;
      const bottom = top + height;
      const sides: Record<'left' | 'right' | 'top' | 'bottom', Side> = {
        left: column === 0 ? 'Left' : 'InsideV',
        right: column === columns - 1 ? 'Right' : 'InsideV',
        top: row === 0 ? 'Top' : 'InsideH',
        bottom: row === rows - 1 ? 'Bottom' : 'InsideH',
      };
      cells.push(
        <g key={`${row}-${column}`}>
          <rect x={left} y={top} width={width} height={height} fill={model.cellColor ?? '#ffffff'} />
          <DiagramLine {...common} x1={left} y1={top} x2={right} y2={top} target={{frame: 'cell', side: sides.top}} label={names[sides.top]} />
          <DiagramLine {...common} x1={right} y1={top} x2={right} y2={bottom} target={{frame: 'cell', side: sides.right}} label={names[sides.right]} />
          <DiagramLine {...common} x1={left} y1={bottom} x2={right} y2={bottom} target={{frame: 'cell', side: sides.bottom}} label={names[sides.bottom]} />
          <DiagramLine {...common} x1={left} y1={top} x2={left} y2={bottom} target={{frame: 'cell', side: sides.left}} label={names[sides.left]} />
        </g>,
      );
    }
  }
  const far = SIZE - frame;
  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} width={SIZE} height={SIZE} className="flex-shrink-0 rounded-lg" role="group">
      <rect width={SIZE} height={SIZE} fill="#ffffff" />
      <rect x={frame} y={frame} width={SIZE - frame * 2} height={SIZE - frame * 2} fill={model.tableColor ?? '#ffffff'} />
      <DiagramLine {...common} x1={frame} y1={frame} x2={far} y2={frame} target={{frame: 'table', side: 'Top'}} label={names.Top} />
      <DiagramLine {...common} x1={far} y1={frame} x2={far} y2={far} target={{frame: 'table', side: 'Right'}} label={names.Right} />
      <DiagramLine {...common} x1={frame} y1={far} x2={far} y2={far} target={{frame: 'table', side: 'Bottom'}} label={names.Bottom} />
      <DiagramLine {...common} x1={frame} y1={frame} x2={frame} y2={far} target={{frame: 'table', side: 'Left'}} label={names.Left} />
      {cells}
    </svg>
  );
}

export function BorderPresetsHint() {
  return (
    <div className="text-xs text-muted">
      <Trans message="Click on the diagram or use the buttons to select borders" />
    </div>
  );
}
