import {useCallback, useEffect, useMemo, useState} from 'react';
import {message, useTrans} from '../../../i18n';
import {toast} from '../../../ui';
import {useEngine, useEngineValue} from '../../../engine/engine-context';
import {useFontCatalogue} from '../../../shell/fonts/font-list';
import type {ChartAdapter, ChartHeadingFormat, ChartModel, ChartOptions, ChartRangeTarget, ChartSeriesRow, ChartSize} from '../../../charts';
import {chartError, type EngineResult} from './chart-errors';

type EngineRow = Omit<ChartSeriesRow, 'id'>;

export interface SheetsChartState extends Omit<ChartModel, 'series' | 'dataSeries'> {
  kind: string;
  series: EngineRow[];
  dataSeries: EngineRow[];
  options: ChartOptions;
  size: ChartSize;
  anchor: number | null;
  alt: {title: string; description: string};
}

interface PickEvent {
  target: ChartRangeTarget;
  value: string;
}

function withIds(rows: EngineRow[]): ChartSeriesRow[] {
  const seen = new Map<string, number>();
  return rows.map(row => {
    const base = `${row.name ?? ''}|${row.range ?? ''}|${row.nameRange ?? ''}`;
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return {...row, id: count ? `${base}#${count}` : base};
  });
}

export function useChartState() {
  const engine = useEngine();
  const changed = useEngineValue('cell:charts:changed', args => args[0] as number, 0);
  const selection = useEngineValue('cell:charts:selection', args => args[0] as {selected?: boolean; picking?: boolean} | null, null);
  const [state, setState] = useState<SheetsChartState | null>(null);
  const refresh = useCallback(() => {
    void engine.client.host<SheetsChartState | null>('chartsState').then(next => setState(current => (next || !selection?.picking ? next : current)));
  }, [engine, selection?.picking]);
  useEffect(() => {
    if (selection?.selected) refresh();
    else setState(null);
  }, [selection, changed, refresh]);
  return [state, setState, refresh] as const;
}

export function useSheetsChartAdapter(state: SheetsChartState | null, setState: (next: SheetsChartState | null) => void, refresh: () => void): ChartAdapter {
  const engine = useEngine();
  const {trans} = useTrans();
  const catalogue = useFontCatalogue();
  const fonts = useMemo(() => catalogue.list.map(font => font.name), [catalogue]);
  const pick = useEngineValue<PickEvent | null>('cell:charts:pick', args => (args[0] as PickEvent) ?? null, null);
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(null);
    setError(null);
  }, [pick?.value, pick?.target?.field, pick?.target?.index]);

  return useMemo<ChartAdapter>(() => {
    const report = (result: EngineResult | null | undefined) => {
      if (result && !result.ok && result.error !== 'NoChart') toast.danger(chartError(result.error));
      refresh();
      return result;
    };
    const run = (method: string, ...args: unknown[]) => void engine.client.host<EngineResult>(method, ...args).then(report);
    const apply = (changes: Record<string, unknown>) =>
      void engine.client.host<SheetsChartState | null>('chartsApply', changes).then(next => {
        if (next) setState(next);
      });
    const chart: ChartModel | null = state
      ? {
          ...state,
          series: withIds(state.series),
          dataSeries: withIds(state.dataSeries),
          labels: state.labels ?? '',
        }
      : null;
    return {
      chart,
      fonts,
      setType: type => run('chartsChangeType', type),
      setHeading: visible => apply({heading: visible, title: trans(message('Chart title'))}),
      setTitle: text => void engine.client.host('chartsSetTitle', text).then(refresh),
      setFormat: (format: Partial<ChartHeadingFormat>) => apply({format}),
      setLegend: visible => apply({legend: visible}),
      setBackground: color => apply({background: color}),
      setBorder: color => apply({border: color}),
      setSeriesColor: (index, color) => apply({seriesColor: {index, color}}),
      data: {
        setSplit: split => run('chartsSetSplit', split),
        removeSeries: index => run('chartsRemoveSeries', index),
        moveSeries: (from, to) => run('chartsMoveSeries', from, to),
        picker: {
          active: pick?.target ?? null,
          value: draft ?? pick?.value ?? '',
          error,
          start: target => void engine.client.host<EngineResult>('chartsPickStart', target).then(result => result && !result.ok && report(result)),
          type: value => {
            setDraft(value);
            setError(null);
            void engine.client.host('chartsPickType', value);
          },
          commit: () =>
            void engine.client.host<EngineResult>('chartsPickCommit', draft ?? pick?.value ?? '').then(result => {
              if (result && !result.ok) setError(trans(chartError(result.error)));
              else refresh();
            }),
          cancel: () => void engine.client.host('chartsPickCancel').then(refresh),
        },
      },
    };
  }, [draft, engine, error, fonts, pick, refresh, setState, state, trans]);
}
