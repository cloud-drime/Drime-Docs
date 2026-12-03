const RECENT_KEY = 'docs.recent-shapes';
export const RECENT_SHAPES_MAX = 8;

export function readRecentShapes(): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
    return Array.isArray(stored) ? stored.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

export function rememberShape(shape: string) {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify([shape, ...readRecentShapes().filter(item => item !== shape)].slice(0, RECENT_SHAPES_MAX)));
  } catch {}
}
