interface DatedValue {
  date?: number[];
}

export interface DateNode {
  key: string;
  level: number;
  part: number;
  leaves: number[];
  children: DateNode[];
}

type DateNodeState = boolean | 'mixed';

export function buildDateTree(values: DatedValue[], timeFormat: boolean, include: (index: number) => boolean = () => true): DateNode[] {
  const depth = timeFormat ? 6 : 3;
  const roots: DateNode[] = [];
  values.forEach((value, index) => {
    if (!value.date || !include(index)) return;
    let siblings = roots;
    let key = '';
    for (let level = 0; level < depth; level++) {
      const part = value.date[level] ?? 0;
      key += `/${part}`;
      let node = siblings.find(item => item.part === part);
      if (!node) {
        node = {key, level, part, leaves: [], children: []};
        siblings.push(node);
      }
      node.leaves.push(index);
      siblings = node.children;
    }
  });
  const order = (nodes: DateNode[]) => {
    nodes.sort((a, b) => a.part - b.part);
    nodes.forEach(node => order(node.children));
  };
  order(roots);
  return roots;
}

export function dateNodeState(node: DateNode, checked: boolean[]): DateNodeState {
  const first = !!checked[node.leaves[0]];
  return node.leaves.every(index => !!checked[index] === first) ? first : 'mixed';
}

export function dateGrouping(values: DatedValue[], timeFormat: boolean, visible: boolean[]): (number | null)[] {
  const grouping: (number | null)[] = values.map(() => null);
  const walk = (nodes: DateNode[]) =>
    nodes.forEach(node => {
      if (dateNodeState(node, visible) !== 'mixed' || !node.children.length) node.leaves.forEach(index => (grouping[index] = node.level));
      else walk(node.children);
    });
  walk(buildDateTree(values, timeFormat));
  return grouping;
}

export function initiallyExpanded(tree: DateNode[]): Set<string> {
  const open = new Set<string>();
  if (tree.length !== 1) return open;
  open.add(tree[0].key);
  if (tree[0].children.length === 1) open.add(tree[0].children[0].key);
  return open;
}
