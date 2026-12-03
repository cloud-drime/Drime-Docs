const ENGINE_CANVAS_SURFACE = '[data-office-document]';

const FALLBACK_CANVAS = {light: [246, 248, 250], dark: [19, 19, 20]} as const;
const FALLBACK_EASE = [0.22, 1, 0.36, 1];
const FALLBACK_GLIDE = 250;

interface EngineLookTokens {
  dark: boolean;
  fg: number[];
  paper: number[];
  canvas: number[];
  primary: number[];
  divider: number;
  muted: number;
  hover: number;
  ease: number[];
  glide: number;
}

function triplet(value: string): number[] | null {
  const parts = value
    .replace(/rgba?\(|\)/g, ' ')
    .split(/[\s,/]+/)
    .filter(Boolean)
    .map(Number);
  if (parts.length < 3 || !parts.slice(0, 3).every(Number.isFinite)) return null;
  if (parts.length >= 4 && parts[3] === 0) return null;
  return parts.slice(0, 3).map(Math.round);
}

function opacity(value: string, fallback: number): number {
  const number = parseFloat(value);
  if (!Number.isFinite(number)) return fallback;
  return value.trim().endsWith('%') ? number / 100 : number;
}

function bezier(value: string): number[] {
  const match = /cubic-bezier\(([^)]+)\)/.exec(value);
  const points = match ? match[1].split(',').map(Number) : [];
  return points.length === 4 && points.every(Number.isFinite) ? points : FALLBACK_EASE;
}

function milliseconds(value: string): number {
  const number = parseFloat(value);
  if (!Number.isFinite(number)) return FALLBACK_GLIDE;
  return value.trim().endsWith('ms') ? number : number * 1000;
}

export function readEngineLook(): EngineLookTokens {
  const root = document.documentElement;
  const dark = root.classList.contains('dark');
  const css = getComputedStyle(root);
  const variable = (name: string) => css.getPropertyValue(name).trim();
  const surface = document.querySelector(ENGINE_CANVAS_SURFACE);
  const canvas =
    (surface && triplet(getComputedStyle(surface).backgroundColor)) ??
    triplet(variable('--docs-canvas')) ??
    [...(dark ? FALLBACK_CANVAS.dark : FALLBACK_CANVAS.light)];
  return {
    dark,
    fg: triplet(variable('--docs-fg-base')) ?? (dark ? [255, 255, 255] : [0, 38, 29]),
    paper: triplet(variable('--docs-paper')) ?? (dark ? [23, 25, 26] : [255, 255, 255]),
    canvas,
    primary: triplet(variable('--docs-primary')) ?? [86, 225, 108],
    divider: opacity(variable('--docs-divider-opacity'), 0.12),
    muted: opacity(variable('--docs-text-muted-opacity'), dark ? 0.7 : 0.6),
    hover: opacity(variable('--docs-hover-opacity'), dark ? 0.08 : 0.04),
    ease: bezier(variable('--docs-ease-out')),
    glide: milliseconds(variable('--docs-duration-fast')),
  };
}

export function watchEngineLook(onChange: (tokens: EngineLookTokens) => void): () => void {
  let last = '';
  let frame = 0;
  const check = () => {
    frame = 0;
    const tokens = readEngineLook();
    const key = JSON.stringify(tokens);
    if (key === last) return;
    last = key;
    onChange(tokens);
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(check);
  };
  const observer = new MutationObserver(schedule);
  observer.observe(document.documentElement, {attributes: true, attributeFilter: ['class', 'style', 'data-theme']});
  observer.observe(document.head, {childList: true});
  check();
  return () => {
    observer.disconnect();
    if (frame) cancelAnimationFrame(frame);
  };
}
