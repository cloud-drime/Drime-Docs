export interface ColumnRow {
  width: number;
  spacing: number;
}

export const MIN_COLUMN_WIDTH = 10;
export const DEFAULT_COLUMN_SPACING = 12.5;

export function roundDecimal(value: number, precision = 2): number {
  const factor = 10 ** precision;
  return Math.round(value * factor) / factor;
}

function equalWidth(total: number, count: number, spacing: number): number {
  return (total - (count - 1) * spacing) / count;
}

function normalise(rows: ColumnRow[]): ColumnRow[] {
  return rows.map((row, index) => ({...row, spacing: index !== rows.length - 1 ? row.spacing : 0}));
}

export function rowsFromProps(props: {equal: boolean; num: number; total: number; space: number; cols: {w: number; space: number}[]}): ColumnRow[] {
  const num = props.equal ? props.num : props.cols.length;
  const width = props.equal && num > 1 ? equalWidth(props.total, num, props.space) : props.total;
  const rows: ColumnRow[] = [];
  for (let i = 0; i < num; i++) {
    if (!props.equal && num > 1) {
      rows.push({width: props.cols[i].w, spacing: props.cols[i].space});
    } else {
      rows.push({width, spacing: props.space});
    }
  }
  return normalise(rows);
}

export function resizeColumns(rows: ColumnRow[], num: number, total: number, equal: boolean, minWidth: number): ColumnRow[] {
  const length = rows.length;
  if (length === 0 || num === length) return rows;

  if (equal) {
    let spacing = length === 1 ? DEFAULT_COLUMN_SPACING : rows[0].spacing;
    let width = (total - spacing * (num - 1)) / num;
    if (width < minWidth) {
      width = minWidth;
      spacing = (total - width * num) / (num - 1);
    }
    return normalise(Array.from({length: num}, () => ({width, spacing})));
  }

  const lastShare = (rows[length - 1].width + (length > 1 ? rows[length - 2].spacing : 0)) / total;
  const ratios = [1];
  const next: {spacing: number; width: number}[] = [];
  let allSpacing = 0;
  let previous = DEFAULT_COLUMN_SPACING;

  for (let i = 0; i < num; i++) {
    let columnSpacing = 0;
    if (i < num - 1) {
      if (i < length - 1) {
        const current = length > 1 ? rows[i].spacing : DEFAULT_COLUMN_SPACING;
        columnSpacing = current / (lastShare * num + 1 - length * lastShare);
      } else {
        columnSpacing = previous;
      }
      previous = columnSpacing;
    }
    ratios[i] = i < length ? rows[i].width / rows[0].width : ratios[length - 1];
    next.push({spacing: columnSpacing, width: 0});
    allSpacing += columnSpacing;
  }

  const widthFirst = (total - allSpacing) / ratios.reduce((a, b) => a + b, 0);
  next.forEach((row, i) => {
    row.width = widthFirst * ratios[i];
  });
  return normalise(next);
}

export function maxColumns(rows: ColumnRow[], total: number, equal: boolean, minWidth: number): number {
  if (equal) return Math.floor(total / minWidth);

  let count = rows.length;
  let ratios: number[] = [];
  let lastShare: number;

  if (count > 1) {
    ratios = rows.map(row => row.width / rows[0].width);
    lastShare = (rows[count - 1].width + rows[count - 2].spacing) / total;
  } else {
    count = 2;
    ratios = [1, 1];
    lastShare = (total - DEFAULT_COLUMN_SPACING) / (2 * total);
  }

  const smallest = Math.min(...ratios);
  ratios = ratios.map(ratio => ratio / smallest);

  const lastWidth = ratios.pop()! * minWidth;
  const summedWithoutLast = ratios.reduce((a, b) => a + b, 0) * minWidth;
  const lastSpacing = rows.length > 1 ? rows[count - 2].spacing : DEFAULT_COLUMN_SPACING;
  const summedSpacing = rows.reduce((sum, row, index) => (index < rows.length - 2 ? sum + row.spacing : sum), 0);

  const a = lastShare * lastWidth;
  const b = (1 - count * lastShare) * lastWidth - lastShare * total + lastShare * summedWithoutLast + (1 - count) * lastShare * lastWidth + lastSpacing;
  const c =
    -total * (1 - count * lastShare) +
    summedWithoutLast * (1 - count * lastShare) +
    lastWidth * (1 - count) * (1 - count * lastShare) +
    summedSpacing +
    lastSpacing * (1 - count);
  return Math.floor((Math.sqrt(b * b - 4 * a * c) - b) / (2 * a) + 0.01);
}

export function makeEqual(rows: ColumnRow[], total: number, minWidth: number): ColumnRow[] {
  if (rows.length === 0) return rows;
  const num = rows.length;
  let spacing = rows[0].spacing;
  let width = equalWidth(total, num, spacing);
  if (width < minWidth) {
    width = minWidth + 0.0001;
    spacing = num > 1 ? (total - num * width) / (num - 1) : 0;
  }
  return normalise(rows.map(() => ({width, spacing})));
}

export function redistribute(rows: ColumnRow[], changedIndex: number, difference: number, kind: 'width' | 'spacing', minWidth: number): ColumnRow[] {
  let remaining = difference;
  const count = rows.length;
  const widths: (number | undefined)[] = [];
  const spacings: (number | undefined)[] = [];

  const factors = (field: 'width' | 'spacing', start: number, end: number, positive: boolean, excluded?: number): number[] => {
    const result: number[] = [];
    let firstNotMinimal: number | undefined;
    for (let i = start; i < end; i++) {
      if (excluded !== undefined && excluded === i) continue;
      const value = rows[i][field];
      if ((field === 'width' && (positive || value > minWidth)) || (field === 'spacing' && value > 0)) {
        if (firstNotMinimal === undefined) firstNotMinimal = i;
        result[i] = value / rows[firstNotMinimal][field];
      }
    }
    if (positive && result.length === 0) {
      for (let i = start; i < end; i++) result[i] = 1;
    }
    return result;
  };

  const distribute = (field: 'width' | 'spacing', start: number, end: number, excluded?: number): (number | undefined)[] => {
    const coefficients = factors(field, start, end, remaining < 0, excluded);
    const minimum = field === 'width' ? minWidth : 0;
    const result: (number | undefined)[] = [];
    while (coefficients.length > 0 && coefficients.reduce((a, b) => a + (b ? 1 : 0), 0) > 0 && remaining !== 0) {
      const unit = remaining / coefficients.reduce((a, b) => a + (b || 0), 0);
      for (let i = start; i < end; i++) {
        if (!coefficients[i] || (excluded !== undefined && excluded === i)) continue;
        let term = unit * coefficients[i];
        const old = result[i] !== undefined ? (result[i] as number) : rows[i][field];
        let value = old - term;
        if (value < minimum) {
          term = old - minimum;
          value = minimum;
          coefficients[i] = 0;
        }
        result[i] = value;
        remaining -= term;
      }
      remaining = roundDecimal(remaining, 6);
    }
    return result;
  };

  const apply = (target: (number | undefined)[], source: (number | undefined)[]) => {
    source.forEach((value, index) => {
      if (value !== undefined) target[index] = value;
    });
  };

  apply(widths, distribute('width', changedIndex + 1, count));
  if (kind === 'width') {
    if (remaining !== 0) apply(spacings, distribute('spacing', 0, count - 1));
    if (remaining !== 0) apply(widths, distribute('width', 0, changedIndex));
  } else {
    if (remaining !== 0) apply(widths, distribute('width', 0, changedIndex + 1));
    if (remaining !== 0) apply(spacings, distribute('spacing', 0, count - 1, changedIndex));
  }

  return rows.map((row, index) => ({
    width: widths[index] ?? row.width,
    spacing: spacings[index] ?? row.spacing,
  }));
}
