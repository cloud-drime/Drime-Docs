import {KeyboardEvent, PointerEvent, useState} from 'react';
import clsx from 'clsx';
import {message, Trans, useTrans} from '../i18n';
import {useCommandRunner} from '../commands/command-context';

const COLUMNS = 10;
const ROWS = 8;
const CELL = 20;

export function TableGridPicker({close, command}: {close: () => void; command: string}) {
  const run = useCommandRunner();
  const {trans} = useTrans();
  const [{columns, rows}, setSize] = useState({columns: 0, rows: 0});

  const insert = (size: {columns: number; rows: number}) => {
    if (size.columns < 1 || size.rows < 1) return;
    close();
    run(command, size);
  };

  const fromPointer = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return {
      columns: Math.min(COLUMNS, Math.max(0, Math.ceil((event.clientX - box.left) / CELL))),
      rows: Math.min(ROWS, Math.max(0, Math.ceil((event.clientY - box.top) / CELL))),
    };
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const move: Record<string, [number, number]> = {ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1]};
    const delta = move[event.key];
    if (delta) {
      event.preventDefault();
      event.stopPropagation();
      setSize(size => ({
        columns: Math.min(COLUMNS, Math.max(1, (size.columns || 1) + delta[0])),
        rows: Math.min(ROWS, Math.max(1, (size.rows || 1) + delta[1])),
      }));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      event.stopPropagation();
      insert({columns, rows});
    }
  };

  const sized = columns > 0 && rows > 0;
  return (
    <div className="px-8 py-6" data-table-grid>
      <div className={clsx('mb-6 h-20 text-xs tabular-nums', sized ? 'font-medium text-main' : 'text-muted')} aria-live="polite">
        {sized ? `${columns} × ${rows}` : <Trans message="Select size" />}
      </div>
      <div
        role="menuitem"
        tabIndex={0}
        aria-label={trans(message('Insert table'))}
        className="grid cursor-pointer rounded outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        style={{gridTemplateColumns: `repeat(${COLUMNS}, ${CELL}px)`, gridAutoRows: CELL, width: COLUMNS * CELL}}
        onPointerMove={event => setSize(fromPointer(event))}
        onPointerLeave={() => setSize({columns: 0, rows: 0})}
        onClick={event => insert(fromPointer(event as unknown as PointerEvent<HTMLDivElement>))}
        onKeyDown={onKeyDown}
      >
        {Array.from({length: COLUMNS * ROWS}, (_, index) => {
          const active = index % COLUMNS < columns && Math.floor(index / COLUMNS) < rows;
          return (
            <span key={index} className="p-[1.5px]">
              <span className={clsx('block h-full w-full rounded-[4px] border', active ? 'border-primary bg-primary/20' : 'border-divider bg-paper')} />
            </span>
          );
        })}
      </div>
    </div>
  );
}
