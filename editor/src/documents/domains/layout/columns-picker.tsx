import clsx from 'clsx';
import {Trans, useTrans} from '../../../i18n';
import {MENU_ROW_RADIUS, Tooltip} from '../../../ui';
import {useCommand, useEditorMode} from '../../../commands/command-context';
import {columnsBlocked, useLayout} from './state';

export function useColumnsAvailable(): boolean {
  const canEdit = useEditorMode() !== 'view';
  const free = useLayout(state => !columnsBlocked(state));
  return canEdit && free;
}

const PRESETS: {id: string; widths: number[]}[] = [
  {id: 'layout.columns-one', widths: [1]},
  {id: 'layout.columns-two', widths: [1, 1]},
  {id: 'layout.columns-three', widths: [1, 1, 1]},
  {id: 'layout.columns-left', widths: [1, 2]},
  {id: 'layout.columns-right', widths: [2, 1]},
];

const TILE_WIDTH = 76;
const TILE_HEIGHT = 84;
const GAP = 6;
const PAGE = {width: 60, height: 72, left: 6, right: 54, top: 8, rows: 8, rowGap: 7.8};
const COLUMN_GAP = 4;

function PageGlyph({widths}: {widths: number[]}) {
  const usable = PAGE.right - PAGE.left - COLUMN_GAP * (widths.length - 1);
  const total = widths.reduce((sum, width) => sum + width, 0);
  let x = PAGE.left;
  const columns = widths.map(width => {
    const column = {x, width: (usable * width) / total};
    x += column.width + COLUMN_GAP;
    return column;
  });
  return (
    <svg viewBox={`0 0 ${PAGE.width} ${PAGE.height}`} width={PAGE.width} height={PAGE.height} aria-hidden="true" focusable="false" className="pointer-events-none">
      {columns.map((column, index) =>
        Array.from({length: PAGE.rows}, (_, row) => (
          <rect
            key={`${index}-${row}`}
            x={column.x}
            y={PAGE.top + row * PAGE.rowGap}
            width={row === PAGE.rows - 1 ? column.width * 0.6 : column.width}
            height={3}
            rx={1.5}
            fill="currentColor"
            opacity={0.28}
          />
        )),
      )}
    </svg>
  );
}

function ColumnTile({id, widths, close}: {id: string; widths: number[]; close: () => void}) {
  const {enabled, checked, label, run} = useCommand(id);
  const {trans} = useTrans();
  return (
    <Tooltip label={<Trans {...label} />} placement="bottom">
      <button
        type="button"
        role="menuitemradio"
        aria-checked={checked === true}
        aria-label={trans(label)}
        disabled={!enabled}
        data-command={id}
        className={clsx(
          'flex items-center justify-center border text-main outline-none transition-colors focus-visible:bg-hover disabled:opacity-40',
          MENU_ROW_RADIUS,
          checked === true ? 'border-transparent bg-selected' : 'border-divider enabled:hover:bg-hover',
        )}
        style={{width: TILE_WIDTH, height: TILE_HEIGHT}}
        onClick={() => {
          close();
          run();
        }}
      >
        <PageGlyph widths={widths} />
      </button>
    </Tooltip>
  );
}

function CustomColumnsRow({close}: {close: () => void}) {
  const {enabled, label, run} = useCommand('layout.columns-custom');
  return (
    <button
      type="button"
      role="menuitem"
      disabled={!enabled}
      data-command="layout.columns-custom"
      className={clsx('flex min-h-[52px] w-full flex-col justify-center px-10 py-8 text-left text-sm text-main outline-none', 'disabled:opacity-40 enabled:hover:bg-hover focus-visible:bg-hover', MENU_ROW_RADIUS)}
      onClick={() => {
        close();
        run();
      }}
    >
      <span className="block">
        <Trans {...label} />
      </span>
      <span className="block text-xs text-muted">
        <Trans message="Adjust column count and width" />
      </span>
    </button>
  );
}

export function ColumnsPicker({close}: {close: () => void}) {
  return (
    <div className="flex flex-col" style={{width: TILE_WIDTH * 3 + GAP * 2}}>
      <div className="px-10 pb-8 pt-6 text-xs text-muted">
        <Trans message="Select column format" />
      </div>
      <div className="grid" style={{gridTemplateColumns: `repeat(3, ${TILE_WIDTH}px)`, gap: GAP}}>
        {PRESETS.map(preset => (
          <ColumnTile key={preset.id} id={preset.id} widths={preset.widths} close={close} />
        ))}
      </div>
      <div role="separator" className="-mx-5 my-5 border-t border-divider" />
      <CustomColumnsRow close={close} />
    </div>
  );
}
