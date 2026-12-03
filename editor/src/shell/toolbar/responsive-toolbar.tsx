import {Fragment, ReactNode, useCallback, useLayoutEffect, useRef, useState} from 'react';
import {AnimatePresence, m, useIsPresent} from 'framer-motion';
import {Trans} from '../../i18n';
import {ToolDropdown} from './toolbar-kit';
import {TOOL_SLIDE, useModeTransition} from './tool-slide';
import {MoreDotsIcon} from '@drime-docs/icons';

export interface ToolbarGroup {
  id: string;
  priority: number;
  node: ReactNode;
}

const MORE_WIDTH = 36;

function GroupSlot({id, animate, onSettled, children}: {id: string; animate: boolean; onSettled: () => void; children: ReactNode}) {
  const present = useIsPresent();
  return (
    <m.div
      data-tool-group={id}
      data-exiting={present ? undefined : ''}
      custom={animate}
      variants={TOOL_SLIDE}
      initial="hidden"
      animate="shown"
      exit="hidden"
      className="flex flex-shrink-0 overflow-hidden"
      onAnimationComplete={onSettled}
    >
      {children}
    </m.div>
  );
}

export function ResponsiveToolbar({groups, density, mode}: {groups: ToolbarGroup[]; density?: 'compact'; mode?: string}) {
  const GAP = density === 'compact' ? 0 : 4;
  const rowRef = useRef<HTMLDivElement>(null);
  const widths = useRef(new Map<string, number>());
  const [hidden, setHidden] = useState<string[]>([]);
  const animate = useModeTransition(mode);
  const latest = useRef(groups);
  latest.current = groups;

  const compute = useCallback(() => {
    const row = rowRef.current;
    if (!row) return;
    const groups = latest.current;
    row.querySelectorAll<HTMLElement>('[data-tool-group]').forEach(element => {
      widths.current.set(element.dataset.toolGroup!, (element.firstElementChild as HTMLElement | null)?.offsetWidth ?? element.offsetWidth);
    });
    const widthOf = (id: string) => widths.current.get(id) ?? 0;
    const available = row.clientWidth;
    const total = groups.reduce((sum, group) => sum + (widthOf(group.id) > 0 ? widthOf(group.id) + GAP : 0), -GAP);
    let next: string[] = [];
    if (total > available) {
      let used = total + GAP + MORE_WIDTH;
      const order = [...groups].sort((a, b) => a.priority - b.priority);
      for (const group of order) {
        if (used <= available) break;
        used -= widthOf(group.id) + GAP;
        next.push(group.id);
      }
      for (const id of [...next].reverse()) {
        const extra = widthOf(id) + GAP;
        if (used + extra > available) continue;
        used += extra;
        next = next.filter(hiddenId => hiddenId !== id);
      }
    }
    setHidden(current => (current.length === next.length && current.every((id, index) => id === next[index]) ? current : next));
  }, [GAP]);

  useLayoutEffect(compute, [compute, groups]);

  useLayoutEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const observer = new ResizeObserver(compute);
    observer.observe(row);
    return () => observer.disconnect();
  }, [compute]);

  const overflow = groups.filter(group => hidden.includes(group.id));

  return (
    <div ref={rowRef} data-density={density} data-animating={animate || undefined} className="flex min-w-0 flex-auto items-center overflow-hidden" style={{gap: GAP}}>
      <AnimatePresence initial={false} custom={animate}>
        {groups.map(group =>
          hidden.includes(group.id) ? null : (
            <GroupSlot key={group.id} id={group.id} animate={animate} onSettled={compute}>
              {group.node}
            </GroupSlot>
          ),
        )}
      </AnimatePresence>
      {overflow.length > 0 && (
        <ToolDropdown label={<Trans message="More" />} caret={false} placement="bottom-end" width={360} trigger={<MoreDotsIcon size="sm" />}>
          {() => (
            <div className="flex flex-wrap gap-4 p-4">
              {overflow.map(group => (
                <Fragment key={group.id}>{group.node}</Fragment>
              ))}
            </div>
          )}
        </ToolDropdown>
      )}
    </div>
  );
}
