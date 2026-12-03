const STROKE = {fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round'} as const;

const MARGIN_PAGE = {width: 22, height: 30, x: 3, y: 2} as const;
const MARGIN_GLYPH = {viewBox: '0 0 28 34', width: 28, height: 34, ...STROKE, strokeWidth: 1.25, 'aria-hidden': true, focusable: false} as const;
const A4_MM = {width: 210, height: 297} as const;

export function MarginPageGlyph({top, left, bottom, right}: {top: number; left: number; bottom: number; right: number}) {
  const {width, height, x, y} = MARGIN_PAGE;
  const inset = (value: number, page: number, size: number) => Math.min(Math.max((value / page) * size, 2.5), size / 2 - 2);
  const x1 = x + inset(left, A4_MM.width, width);
  const x2 = x + width - inset(right, A4_MM.width, width);
  const y1 = y + inset(top, A4_MM.height, height);
  const y2 = y + height - inset(bottom, A4_MM.height, height);
  return (
    <svg {...MARGIN_GLYPH}>
      <rect x={x} y={y} width={width} height={height} rx="1.5" />
      <path d={`M${x1} ${y}V${y + height}M${x2} ${y}V${y + height}M${x} ${y1}H${x + width}M${x} ${y2}H${x + width}`} />
    </svg>
  );
}

export function CustomMarginGlyph() {
  const {width, height, x, y} = MARGIN_PAGE;
  return (
    <svg {...MARGIN_GLYPH}>
      <rect x={x} y={y} width={width} height={height} rx="1.5" strokeDasharray="2.5 2.5" />
      <rect x={x + 4} y={y + 5} width={width - 8} height={height - 10} strokeDasharray="2 2" opacity="0.7" />
    </svg>
  );
}
