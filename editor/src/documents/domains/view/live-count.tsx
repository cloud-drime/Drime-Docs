import {useEffect, useState, useSyncExternalStore} from 'react';
import clsx from 'clsx';
import {CheckIcon} from '@drime-docs/icons';
import {message, type MessageDescriptor, Trans} from '../../../i18n';
import {Menu, MenuDivider, MenuItem, MenuTrigger} from '../../../ui';
import {useEngine, useEngineEvent, useEngineValue} from '../../../engine/engine-context';
import {useViewFlag} from './view-state';

type LiveMetric ='words' | 'symbols' | 'symbolsWithSpaces' | 'pages';

interface LivePrefs {
  on: boolean;
  metric: LiveMetric;
}

interface Stats {
  pages: number;
  words: number;
  symbols: number;
  symbolsWithSpaces: number;
}

interface LiveCount {
  total: Stats;
  selection: Omit<Stats, 'pages'> | null;
}

const KEY = 'docs.word-count-live';
const METRICS: LiveMetric[] = ['words', 'symbols', 'symbolsWithSpaces', 'pages'];
const HIDE = 'hide';

const METRIC_LABELS: Record<LiveMetric, MessageDescriptor> = {
  words: message('Words'),
  symbols: message('Characters'),
  symbolsWithSpaces: message('Characters with spaces'),
  pages: message('Pages'),
};

const TOTAL_TEXT: Record<LiveMetric, MessageDescriptor> = {
  words: message(':count words'),
  symbols: message(':count characters'),
  symbolsWithSpaces: message(':count characters with spaces'),
  pages: message(':count pages'),
};

const PART_TEXT: Record<Exclude<LiveMetric, 'pages'>, MessageDescriptor> = {
  words: message(':selected of :total words'),
  symbols: message(':selected of :total characters'),
  symbolsWithSpaces: message(':selected of :total characters with spaces'),
};

function read(): LivePrefs {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<LivePrefs> | null;
    return {on: saved?.on === true, metric: METRICS.includes(saved?.metric as LiveMetric) ? (saved!.metric as LiveMetric) : 'words'};
  } catch {
    return {on: false, metric: 'words'};
  }
}

let prefs = read();
const listeners = new Set<() => void>();

export function setLiveCount(next: Partial<LivePrefs>) {
  prefs = {...prefs, ...next};
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {}
  listeners.forEach(listener => listener());
}

export function useLiveCountPrefs(): LivePrefs {
  return useSyncExternalStore(
    listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => prefs,
  );
}

const format = (value: number) => value.toLocaleString();

export function LiveWordCount() {
  const engine = useEngine();
  const {on, metric} = useLiveCountPrefs();
  const ready = useEngineValue('docs:engine-status', args => args[0] === 'ready', false);
  const rulers = useViewFlag('rulers');
  const [count, setCount] = useState<LiveCount | null>(null);

  useEngineEvent('docs:live-count', (next: LiveCount) => setCount(next));

  useEffect(() => {
    if (!ready || !on) return;
    void engine.client.host('wordCountLive', true).catch(() => {});
    return () => {
      setCount(null);
      void engine.client.host('wordCountLive', false).catch(() => {});
    };
  }, [engine, ready, on]);

  if (!on || !count) return null;
  const part = metric !== 'pages' && count.selection && count.selection[metric] > 0 ? count.selection[metric] : null;
  const text =
    part !== null && metric !== 'pages' ? (
      <Trans {...PART_TEXT[metric]} values={{selected: format(part), total: format(count.total[metric])}} />
    ) : (
      <Trans {...TOTAL_TEXT[metric]} values={{count: format(count.total[metric])}} />
    );

  return (
    <div className={clsx('absolute z-10 max-md:hidden', rulers ? 'bottom-12 left-28' : 'bottom-12 left-12')} data-live-count>
      <MenuTrigger
        placement="top-start"
        onItemSelected={value => (value === HIDE ? setLiveCount({on: false}) : setLiveCount({metric: value as LiveMetric}))}
      >
        <button
          type="button"
          className="flex h-32 items-center whitespace-nowrap rounded-[10px] border border-chip bg-chip px-12 text-[13px] font-medium tabular-nums text-main outline-none transition-[filter] duration-150 hover:brightness-[.96] focus-visible:ring-2 focus-visible:ring-primary/40 motion-reduce:transition-none dark:hover:brightness-[1.15]"
        >
          {text}
        </button>
        <Menu>
          {METRICS.map(item => (
            <MenuItem key={item} value={item} startIcon={<span className="flex w-20 justify-center">{item === metric && <CheckIcon size="sm" />}</span>}>
              <Trans {...METRIC_LABELS[item]} />
            </MenuItem>
          ))}
          <MenuDivider />
          <MenuItem value={HIDE} startIcon={<span className="w-20" />}>
            <Trans message="Hide word count" />
          </MenuItem>
        </Menu>
      </MenuTrigger>
    </div>
  );
}
