import {type ReactNode, useMemo, useState} from 'react';
import clsx from 'clsx';
import {ChevronDownIcon} from '@drime-docs/icons';
import {message, type Translate, useTrans} from '../../../i18n';
import {Checkbox} from '../../../ui';
import {buildDateTree, type DateNode, dateNodeState, initiallyExpanded} from './date-tree';
import {MONTHS} from './filter-conditions';

interface DateRowValue {
  text: string;
  repeats: number;
  date?: number[];
}

const pad = (part: number) => String(part).padStart(2, '0');

const monthName = (month: number, trans: Translate) => (MONTHS[month] ? trans(MONTHS[month]) : String(month + 1));

export function dateSearchText(date: number[], trans: Translate) {
  return `${date[0]} ${monthName(date[1], trans)} ${date[2]}`;
}

function nodeLabel(node: DateNode, trans: Translate) {
  if (node.level === 1) return monthName(node.part, trans);
  if (node.level === 3) return pad(node.part);
  if (node.level > 3) return `:${pad(node.part)}`;
  return String(node.part);
}

export function FilterDateTree({
  values,
  timeFormat,
  checked,
  matches,
  searching,
  onToggle,
}: {
  values: DateRowValue[];
  timeFormat: boolean;
  checked: boolean[];
  matches: boolean[];
  searching: boolean;
  onToggle: (indices: number[], value: boolean) => void;
}) {
  const {trans} = useTrans();
  const tree = useMemo(() => buildDateTree(values, timeFormat, index => matches[index]), [values, timeFormat, matches]);
  const [expanded, setExpanded] = useState(() => initiallyExpanded(buildDateTree(values, timeFormat)));

  const toggleOpen = (key: string) =>
    setExpanded(current => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const rows: ReactNode[] = [];
  const walk = (nodes: DateNode[]) =>
    nodes.forEach(node => {
      const leaf = !node.children.length;
      const open = searching || expanded.has(node.key);
      const state = dateNodeState(node, checked);
      const count = leaf ? node.leaves.reduce((sum, index) => sum + (values[index].repeats || 1), 0) : 0;
      rows.push(
        <div
          key={node.key}
          role="treeitem"
          aria-level={node.level + 1}
          aria-expanded={leaf ? undefined : open}
          aria-selected={state === true}
          className="flex h-32 flex-shrink-0 items-center gap-2 rounded-lg pr-6 hover:bg-hover"
          style={{paddingLeft: node.level * 16}}
        >
          {leaf ? (
            <span className="h-20 w-20 flex-shrink-0" />
          ) : (
            <button
              type="button"
              aria-label={trans(open ? message('Collapse') : message('Expand'))}
              className="flex h-20 w-20 flex-shrink-0 items-center justify-center rounded-md text-muted hover:text-main"
              onClick={() => toggleOpen(node.key)}
            >
              <ChevronDownIcon size="xs" className={clsx('transition-transform', !open && '-rotate-90')} />
            </button>
          )}
          <label className="flex h-full min-w-0 flex-auto cursor-pointer items-center gap-8 px-4 text-sm">
            <Checkbox size="sm" checked={state === true} isIndeterminate={state === 'mixed'} onChange={() => onToggle(node.leaves, state === false)} />
            <span className="min-w-0 flex-auto truncate">{nodeLabel(node, trans)}</span>
            {count > 1 && <span className="text-xs tabular-nums text-muted">{count}</span>}
          </label>
        </div>,
      );
      if (!leaf && open) walk(node.children);
    });
  walk(tree);

  return (
    <div role="tree" className="flex flex-col">
      {rows}
    </div>
  );
}
