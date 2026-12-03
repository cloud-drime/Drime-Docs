import {ReactNode, useState} from 'react';
import clsx from 'clsx';
import {AnimatePresence, m} from 'framer-motion';
import {ChevronDownIcon, ChevronRightIcon} from '@drime-docs/icons';
import {Trans, useTrans} from '../i18n';
import {SIDE_BUBBLE_TRANSITION, Tooltip} from '../ui';
import {ChartGlyph} from './chart-glyph';
import {CHART_GROUPS, ChartTypeEntry, MORE_CHARTS} from './chart-types';

const TILE = 44;
const SMALL_TILE = 34;
const COLUMNS = 3;
const GAP = 8;
const WIDTH = COLUMNS * TILE + (COLUMNS - 1) * GAP;

function ChartTile({entry, size, current, disabled, onPick}: {entry: ChartTypeEntry; size: number; current: boolean; disabled?: boolean; onPick: (type: number) => void}) {
  const {trans} = useTrans();
  const label = trans(entry.label);
  return (
    <Tooltip label={label} placement="bottom" delay={150}>
      <button
        type="button"
        role="menuitemradio"
        aria-checked={current}
        aria-label={label}
        disabled={disabled}
        data-chart-type={entry.type}
        className={clsx(
          'docs-press group flex flex-shrink-0 items-center justify-center border text-primary outline-none transition-[background-color,border-color,box-shadow] duration-150',
          'disabled:pointer-events-none disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-primary/40',
          size === TILE ? 'rounded-xl' : 'rounded-[10px]',
          current ? 'border-primary bg-primary/[0.08] ring-1 ring-primary' : 'border-divider hover:border-transparent hover:bg-alt dark:hover:bg-white/[0.06]',
        )}
        style={{width: size, height: size}}
        onClick={() => onPick(entry.type)}
      >
        <span className="transition-transform duration-150 group-hover:scale-105 motion-reduce:transition-none">
          <ChartGlyph name={entry.glyph} depth={entry.depth} size={size === TILE ? 28 : 22} />
        </span>
      </button>
    </Tooltip>
  );
}

function PickerRow({children, icon, trailing, expanded, disabled, onClick, ...data}: {children: ReactNode; icon?: ReactNode; trailing: ReactNode; expanded?: boolean; disabled?: boolean; onClick: () => void; [key: `data-${string}`]: string}) {
  return (
    <button
      type="button"
      aria-expanded={expanded}
      disabled={disabled}
      className="docs-press -mx-4 flex h-34 items-center gap-8 rounded-lg px-4 text-[13px] text-muted outline-none transition-colors duration-150 hover:bg-alt hover:text-main focus-visible:bg-alt disabled:opacity-40 dark:hover:bg-white/[0.06]"
      onClick={onClick}
      {...data}
    >
      {icon}
      <span className="min-w-0 flex-auto truncate text-left">{children}</span>
      {trailing}
    </button>
  );
}

export interface ChartPickerProps {
  current?: number | null;
  disabled?: boolean;
  onPick: (type: number) => void;
  onRecommended?: () => void;
}

export function ChartPicker({current, disabled, onPick, onRecommended}: ChartPickerProps) {
  const inMore = MORE_CHARTS.some(entry => entry.type === current);
  const [more, setMore] = useState(inMore);
  return (
    <div className="flex flex-col px-6 pb-4" style={{width: WIDTH + 12}} data-chart-picker="">
      {CHART_GROUPS.map(group => (
        <section key={group.id} className="flex flex-col">
          <div className="pb-6 pt-8 text-[13px] text-muted">
            <Trans {...group.label} />
          </div>
          <div className="grid" style={{gridTemplateColumns: `repeat(${COLUMNS}, ${TILE}px)`, gap: GAP}}>
            {group.types.map(entry => (
              <ChartTile key={entry.type} entry={entry} size={TILE} current={entry.type === current} disabled={disabled} onPick={onPick} />
            ))}
          </div>
        </section>
      ))}
      <div className="mt-10 flex flex-col">
        <PickerRow expanded={more} trailing={<ChevronDownIcon size="sm" className={clsx('transition-transform duration-200', !more && '-rotate-90')} />} onClick={() => setMore(open => !open)}>
          <Trans message="More charts" />
        </PickerRow>
        <AnimatePresence initial={false}>
          {more && (
            <m.div key="more" initial={{height: 0, opacity: 0}} animate={{height: 'auto', opacity: 1}} exit={{height: 0, opacity: 0}} transition={SIDE_BUBBLE_TRANSITION} className="overflow-hidden">
              <div className="grid pb-4 pt-6" style={{gridTemplateColumns: `repeat(4, ${SMALL_TILE}px)`, gap: (WIDTH - 4 * SMALL_TILE) / 3}} data-chart-picker-more="">
                {MORE_CHARTS.map(entry => (
                  <ChartTile key={entry.type} entry={entry} size={SMALL_TILE} current={entry.type === current} disabled={disabled} onPick={onPick} />
                ))}
              </div>
            </m.div>
          )}
        </AnimatePresence>
        {onRecommended && (
          <PickerRow disabled={disabled} trailing={<ChevronRightIcon size="sm" />} onClick={onRecommended} data-chart-recommended-open="">
            <Trans message="Recommended charts" />
          </PickerRow>
        )}
      </div>
    </div>
  );
}
