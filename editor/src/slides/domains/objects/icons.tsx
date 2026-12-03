import {createSvgIcon} from '../../../ui';
import {LINE_BEGIN} from '../../../media/constants';

export const LineWeightIcon = createSvgIcon(
  <g fill="none" stroke="currentColor" strokeLinecap="round">
    <path d="M4.75 6.5h14.5" strokeWidth={1} />
    <path d="M4.75 11.75h14.5" strokeWidth={2} />
    <path d="M4.75 17.5h14.5" strokeWidth={3.25} />
  </g>,
  'LineWeight',
);

export const LineDashIcon = createSvgIcon(
  <g fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round">
    <path d="M4.75 6.5h14.5" />
    <path d="M4.75 12h3.5M10.25 12h3.5M15.75 12h3.5" />
    <path d="M4.75 17.5h.01M8.375 17.5h.01M12 17.5h.01M15.625 17.5h.01M19.25 17.5h.01" strokeWidth={2} />
  </g>,
  'LineDash',
);

function headPath(style: number, x: number, flip: boolean) {
  const d = flip ? -1 : 1;
  const tip = x;
  const back = x - 6 * d;
  switch (style) {
    case LINE_BEGIN.Triangle:
      return <path d={`M${tip} 12L${back} 8.5V15.5Z`} fill="currentColor" stroke="none" />;
    case LINE_BEGIN.Arrow:
      return <path d={`M${back} 8.5L${tip} 12L${back} 15.5`} fill="none" />;
    case LINE_BEGIN.Stealth:
      return <path d={`M${tip} 12L${back} 8.5L${x - 4 * d} 12L${back} 15.5Z`} fill="currentColor" stroke="none" />;
    case LINE_BEGIN.Diamond:
      return <path d={`M${tip} 12L${x - 3.5 * d} 8.5L${x - 7 * d} 12L${x - 3.5 * d} 15.5Z`} fill="currentColor" stroke="none" />;
    case LINE_BEGIN.Oval:
      return <circle cx={x - 3 * d} cy={12} r={3} fill="currentColor" stroke="none" />;
    default:
      return null;
  }
}

const LINE_END: Record<number, number> = {
  [LINE_BEGIN.None]: 0,
  [LINE_BEGIN.Arrow]: 0.5,
  [LINE_BEGIN.Triangle]: 4,
  [LINE_BEGIN.Stealth]: 3,
  [LINE_BEGIN.Diamond]: 5,
  [LINE_BEGIN.Oval]: 4,
};

export function ArrowheadGlyph({style, side, width = 32}: {style: number; side: 'start' | 'end'; width?: number}) {
  const start = side === 'start';
  const inset = LINE_END[style] ?? 0;
  const x1 = start ? 4 + inset : 4;
  const x2 = start ? width - 4 : width - 4 - inset;
  return (
    <svg viewBox={`0 0 ${width} 24`} width={width} height={20} stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={`M${x1} 12H${x2}`} fill="none" />
      {headPath(style, start ? 4 : width - 4, start)}
    </svg>
  );
}
