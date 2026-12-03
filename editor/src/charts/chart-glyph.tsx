import {ReactNode} from 'react';
import type {ChartGlyphName} from './chart-types';

const SOFT = {fill: 'currentColor', fillOpacity: 0.28};
const SOLID = {fill: 'currentColor', fillOpacity: 0.85};

function bars(variant: 'clustered' | 'stacked' | 'percent', horizontal: boolean): ReactNode {
  const heights = [9, 14, 11];
  const lower = [5, 8, 4];
  return heights.map((height, index) => {
    const slot = 4.5 + index * 5.5;
    const full = variant === 'percent' ? 16 : height;
    const split = variant === 'clustered' ? 0 : variant === 'percent' ? lower[index] + 3 : lower[index];
    if (horizontal) {
      return (
        <g key={index}>
          <rect x={4} y={slot} width={full} height={3.5} rx={1} {...SOFT} />
          {split > 0 && <rect x={4} y={slot} width={split} height={3.5} rx={1} {...SOLID} />}
        </g>
      );
    }
    return (
      <g key={index}>
        <rect x={slot} y={20 - full} width={3.5} height={full} rx={1} {...SOFT} />
        {split > 0 && <rect x={slot} y={20 - split} width={3.5} height={split} rx={1} {...SOLID} />}
      </g>
    );
  });
}

function markers(points: number[][]) {
  return points.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={1.4} {...SOLID} stroke="none" />);
}

const ART: Record<ChartGlyphName, () => ReactNode> = {
  column: () => bars('clustered', false),
  'column-stacked': () => bars('stacked', false),
  'column-percent': () => bars('percent', false),
  bar: () => bars('clustered', true),
  'bar-stacked': () => bars('stacked', true),
  'bar-percent': () => bars('percent', true),
  line: () => (
    <>
      <path d="M4 17 9 9l5 6 6-9" />
      <path d="M4 13l5 3 5-5 6 2" strokeOpacity={0.45} />
    </>
  ),
  'line-stacked': () => (
    <>
      <path d="M4 15l5-4 5 3 6-6" />
      <path d="M4 19l5-3 5 2 6-4" strokeOpacity={0.45} />
    </>
  ),
  'line-percent': () => (
    <>
      <path d="M4 6h16" />
      <path d="M4 15l5-4 5 3 6-5" strokeOpacity={0.45} />
    </>
  ),
  'line-markers': () => (
    <>
      <path d="M4 17 9 9l5 6 6-9" />
      {markers([
        [4, 17],
        [9, 9],
        [14, 15],
        [20, 6],
      ])}
    </>
  ),
  'line-stacked-markers': () => (
    <>
      <path d="M4 15l5-4 5 3 6-6" />
      <path d="M4 19l5-3 5 2 6-4" strokeOpacity={0.45} />
      {markers([
        [4, 15],
        [9, 11],
        [14, 14],
        [20, 8],
      ])}
    </>
  ),
  'line-percent-markers': () => (
    <>
      <path d="M4 6h16" />
      <path d="M4 15l5-4 5 3 6-5" strokeOpacity={0.45} />
      {markers([
        [4, 6],
        [9, 6],
        [14, 6],
        [20, 6],
      ])}
    </>
  ),
  pie: () => (
    <>
      <circle cx={12} cy={12} r={8} />
      <path d="M12 12V4a8 8 0 0 1 7.6 10.5Z" {...SOFT} />
    </>
  ),
  doughnut: () => (
    <>
      <circle cx={12} cy={12} r={8} />
      <circle cx={12} cy={12} r={4} />
      <path d="M12 4a8 8 0 0 1 8 8h-4a4 4 0 0 0-4-4Z" {...SOFT} />
    </>
  ),
  area: () => (
    <>
      <path d="M4 20v-7l5-6 5 6 6-4v11Z" {...SOFT} />
      <path d="M4 13l5-6 5 6 6-4" />
    </>
  ),
  'area-stacked': () => (
    <>
      <path d="M4 20v-9l5-4 5 3 6-4v14Z" {...SOFT} />
      <path d="M4 20v-4l5-2 5 2 6-3v7Z" {...SOLID} stroke="none" />
      <path d="M4 11l5-4 5 3 6-4" />
    </>
  ),
  'area-percent': () => (
    <>
      <rect x={4} y={4} width={16} height={16} rx={1.5} {...SOFT} />
      <path d="M4 20v-7l5-2 5 3 6-4v10Z" {...SOLID} stroke="none" />
    </>
  ),
  scatter: () =>
    markers([
      [5, 17],
      [8, 12],
      [11, 15],
      [13, 8],
      [16, 11],
      [19, 6],
      [18, 15],
    ]),
  'scatter-line': () => (
    <>
      <path d="M5 17l4-5 4 3 6-8" />
      {markers([
        [5, 17],
        [9, 12],
        [13, 15],
        [19, 7],
      ])}
    </>
  ),
  'scatter-smooth': () => (
    <>
      <path d="M5 17c3-8 5-1 8-4s4-6 6-6" />
      {markers([
        [5, 17],
        [13, 13],
        [19, 7],
      ])}
    </>
  ),
  stock: () => (
    <>
      <path d="M7 5v14M12 8v12M17 4v11" />
      <rect x={5.5} y={8} width={3} height={6} rx={0.75} {...SOLID} />
      <rect x={10.5} y={11} width={3} height={5} rx={0.75} {...SOFT} />
      <rect x={15.5} y={6} width={3} height={5} rx={0.75} {...SOLID} />
    </>
  ),
  radar: () => (
    <>
      <path d="M12 4l7.6 5.5-2.9 9H7.3l-2.9-9Z" strokeOpacity={0.45} />
      <path d="M12 7.5l4.5 3-1.8 5.5H9.8l-2.3-5Z" />
    </>
  ),
  'radar-filled': () => (
    <>
      <path d="M12 4l7.6 5.5-2.9 9H7.3l-2.9-9Z" strokeOpacity={0.45} />
      <path d="M12 7.5l4.5 3-1.8 5.5H9.8l-2.3-5Z" {...SOFT} />
    </>
  ),
  combo: () => (
    <>
      {bars('clustered', false)}
      <path d="M5 10l6-5 6 3" />
    </>
  ),
};

export function ChartGlyph({name, depth, size = 24}: {name: ChartGlyphName; depth?: boolean; size?: number}) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {depth && <path d="M20.5 20.5 22 19V5.5" strokeOpacity={0.45} />}
      {ART[name]()}
    </svg>
  );
}
