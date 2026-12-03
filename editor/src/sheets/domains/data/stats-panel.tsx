import {ReactNode, useCallback, useEffect, useRef, useState} from 'react';
import {ChevronLeftIcon, ChevronRightIcon} from '@drime-docs/icons';
import {message, Trans, useTrans} from '../../../i18n';
import {IconButton, Tooltip} from '../../../ui';
import {useEngine, useEngineValue} from '../../../engine/engine-context';
import {PanelHeader} from '../../../shell/panels/panel-header';

interface ColumnStats {
  column: string;
  ready: boolean;
  count?: number;
  numbers?: number;
  sum?: string | number;
  average?: string | number;
  min?: string | number;
  max?: string | number;
}

const MAX_COLUMN = 16384;

function shift(column: string, delta: number) {
  let number = 0;
  for (const char of column) number = number * 26 + (char.charCodeAt(0) - 64);
  number = Math.max(1, Math.min(MAX_COLUMN, number + delta));
  let out = '';
  while (number > 0) {
    const rest = (number - 1) % 26;
    out = String.fromCharCode(65 + rest) + out;
    number = Math.floor((number - 1) / 26);
  }
  return out;
}

function Stat({label, value}: {label: ReactNode; value: ReactNode}) {
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-alt px-12 py-10">
      <span className="text-xs text-muted">{label}</span>
      <span className="truncate text-base font-semibold tabular-nums text-main">{value === undefined || value === null || value === '' ? '–' : value}</span>
    </div>
  );
}

export function ColumnStatsPanel() {
  const engine = useEngine();
  const {trans} = useTrans();
  const name = useEngineValue('asc_onSelectionNameChanged', args => String(args[0] ?? ''), '');
  const selectedColumn = name.split(':')[0].replace(/[$0-9]/g, '').split('!').pop() || 'A';
  const [column, setColumn] = useState<string | null>(null);
  const [stats, setStats] = useState<ColumnStats | null>(null);
  const busy = useRef(false);

  const load = useCallback(
    async (target: string) => {
      if (busy.current) return;
      busy.current = true;
      try {
        setStats(await engine.client.host<ColumnStats>('cellColumnStats', target));
      } finally {
        busy.current = false;
      }
    },
    [engine],
  );

  useEffect(() => {
    if (busy.current || /^[A-Z]+$/.test(selectedColumn) === false) return;
    setColumn(selectedColumn);
  }, [selectedColumn]);

  useEffect(() => {
    if (column) void load(column);
  }, [column, load]);

  return (
    <>
      <PanelHeader title={<Trans message="Column statistics" />} />
      <div className="flex flex-col gap-14 px-18 py-14">
        <div className="flex items-center gap-6">
          <Tooltip label={<Trans message="Previous column" />}>
            <IconButton size="xs" aria-label={trans(message('Previous column'))} disabled={!column || column === 'A'} onClick={() => column && setColumn(shift(column, -1))}>
              <ChevronLeftIcon size="sm" />
            </IconButton>
          </Tooltip>
          <span className="min-w-0 flex-auto text-center text-sm font-medium">
            <Trans message="Column :column" values={{column: column ?? '–'}} />
          </span>
          <Tooltip label={<Trans message="Next column" />}>
            <IconButton size="xs" aria-label={trans(message('Next column'))} disabled={!column} onClick={() => column && setColumn(shift(column, 1))}>
              <ChevronRightIcon size="sm" />
            </IconButton>
          </Tooltip>
        </div>
        {stats && !stats.ready ? (
          <p className="text-sm text-muted">
            <Trans message="Statistics are not available for this column." />
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-8">
            <Stat label={<Trans message="Filled cells" />} value={stats?.count} />
            <Stat label={<Trans message="Numbers" />} value={stats?.numbers} />
            <Stat label={<Trans message="Sum" />} value={stats?.sum} />
            <Stat label={<Trans message="Average" />} value={stats?.average} />
            <Stat label={<Trans message="Minimum" />} value={stats?.min} />
            <Stat label={<Trans message="Maximum" />} value={stats?.max} />
          </div>
        )}
        <p className="text-xs text-muted">
          <Trans message="Follows the selected column. Values are computed over the whole column." />
        </p>
      </div>
    </>
  );
}
