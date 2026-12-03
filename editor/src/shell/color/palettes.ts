export const PALETTE_ROWS = [
  ['#000000', '#404040', '#737373', '#a9a9a9', '#d3d3d3', '#ededed', '#ffffff'],
  ['#5c0a14', '#8b0000', '#c83063', '#ff0000', '#ff6b6b', '#ffadad', '#ffe3e3'],
  ['#5c2a00', '#8a4b00', '#de6907', '#ff8a00', '#ffb45c', '#ffd6a3', '#fff1e0'],
  ['#4d4000', '#808000', '#c9a400', '#ffd600', '#ffff00', '#fff68f', '#fffcd6'],
  ['#00331a', '#006400', '#05ab58', '#00ff00', '#6ee7a0', '#b6f2cf', '#e5faee'],
  ['#00383d', '#008b8b', '#209fbc', '#00ffff', '#7de3f0', '#c0f2f8', '#e6fbfd'],
  ['#00008b', '#1e3a8a', '#0000ff', '#3656ee', '#6e8bff', '#afc0ff', '#e5ebff'],
  ['#3d0a4f', '#800080', '#a072e6', '#ff00ff', '#e08cff', '#f0c4ff', '#fae8ff'],
];

export const PALETTE_COLUMNS = PALETTE_ROWS[0].length;

export const SWATCHES = PALETTE_ROWS.flat();

export const DEFAULT_FILL = '#05ab58';

export const SWATCH_SIZE = 24;
export const SWATCH_GAP = 6;

export const HAIRLINE = 'inset 0 0 0 1px rgb(var(--docs-fg-base) / 0.14)';

export const CHECKER =
  'linear-gradient(45deg,#d4d4d8 25%,transparent 25%),linear-gradient(-45deg,#d4d4d8 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#d4d4d8 75%),linear-gradient(-45deg,transparent 75%,#d4d4d8 75%)';

export function toHex(value: string | null | undefined): string | null {
  if (!value) return null;
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(value.trim());
  if (!m) return null;
  const digits = m[1].toLowerCase();
  return '#' + (digits.length === 3 ? digits.replace(/./g, c => c + c) : digits.slice(0, 6));
}

export function isLightColor(hex: string): boolean {
  const color = toHex(hex);
  if (!color) return false;
  const n = parseInt(color.slice(1), 16);
  return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 190;
}
