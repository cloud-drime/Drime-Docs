export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export interface Hsv {
  h: number;
  s: number;
  v: number;
}

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export const clampChannel = (value: number) => clamp(Math.round(value), 0, 255);

export function hexToRgb(hex: string): Rgb {
  const n = parseInt(hex.replace('#', ''), 16);
  return {r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255};
}

export function rgbToHex({r, g, b}: Rgb): string {
  return '#' + [r, g, b].map(channel => clampChannel(channel).toString(16).padStart(2, '0')).join('');
}

export function rgbToHsv({r, g, b}: Rgb, hue = 0): Hsv {
  const red = r / 255;
  const green = g / 255;
  const blue = b / 255;
  const max = Math.max(red, green, blue);
  const delta = max - Math.min(red, green, blue);
  let h = hue;
  if (delta) {
    if (max === red) h = 60 * (((green - blue) / delta) % 6);
    else if (max === green) h = 60 * ((blue - red) / delta + 2);
    else h = 60 * ((red - green) / delta + 4);
  }
  return {h: (h + 360) % 360, s: max ? delta / max : 0, v: max};
}

export function hsvToRgb({h, s, v}: Hsv): Rgb {
  const chroma = v * s;
  const x = chroma * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - chroma;
  const [red, green, blue] =
    h < 60 ? [chroma, x, 0] : h < 120 ? [x, chroma, 0] : h < 180 ? [0, chroma, x] : h < 240 ? [0, x, chroma] : h < 300 ? [x, 0, chroma] : [chroma, 0, x];
  return {r: clampChannel((red + m) * 255), g: clampChannel((green + m) * 255), b: clampChannel((blue + m) * 255)};
}

export const hueColor = (h: number) => rgbToHex(hsvToRgb({h, s: 1, v: 1}));
