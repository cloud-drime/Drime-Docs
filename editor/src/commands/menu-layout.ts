import {type MenuNode, sep} from './command';

export function nodeId(node: MenuNode): string | null {
  return node.type === 'separator' ? null : node.id;
}

export function tidy(nodes: MenuNode[]): MenuNode[] {
  const out: MenuNode[] = [];
  nodes.forEach(node => {
    if (node.type === 'separator' && (!out.length || out[out.length - 1].type === 'separator')) return;
    out.push(node);
  });
  while (out.length && out[out.length - 1].type === 'separator') out.pop();
  return out;
}

export function arrange<Slot extends object = never>(
  layout: readonly (string | Slot)[] | undefined,
  pool: MenuNode[],
  expand?: (slot: Slot, place: (slots: readonly (string | Slot)[]) => MenuNode[]) => MenuNode[],
): MenuNode[] {
  if (!layout) return pool;
  const byId = new Map<string, MenuNode>();
  pool.forEach(node => {
    const key = nodeId(node);
    if (key && !byId.has(key)) byId.set(key, node);
  });
  const used = new Set<string>();

  const place = (slots: readonly (string | Slot)[]): MenuNode[] =>
    slots.flatMap((slot): MenuNode[] => {
      if (typeof slot !== 'string') return expand ? expand(slot, place) : [];
      if (slot === '|') return [sep];
      const node = byId.get(slot);
      if (!node) return [];
      used.add(slot);
      return [node];
    });

  const placed = place(layout);
  const rest = pool.filter(node => {
    const key = nodeId(node);
    return !!key && !used.has(key);
  });
  return rest.length ? [...placed, sep, ...rest] : placed;
}
