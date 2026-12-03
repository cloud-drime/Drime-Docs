import {useCallback, useEffect, useMemo, useState} from 'react';
import {TuneIcon} from '@drime-docs/icons';
import {message, Trans, useTrans} from '../../../i18n';
import {toast} from '../../../ui';
import {useEngine, useEngineValue} from '../../../engine/engine-context';
import {useCommandRunner} from '../../../commands/command-context';
import {usePanelScope} from '../../../shell/panels/panel-header';
import {useFontCatalogue} from '../../../shell/fonts/font-list';
import {
  type ChartAdapter,
  ChartActionRow,
  type ChartHeadingFormat,
  ChartMoreOptions,
  type ChartModel,
  type ChartOptions,
  ChartPanel,
  type ChartSeriesRow,
  type ChartSize,
  ChartSizeGroup,
  COMBO_CHART_TYPES,
} from '../../../charts';

interface SlideChartState extends Omit<ChartModel, 'series'> {
  kind: string;
  series: Omit<ChartSeriesRow, 'id'>[];
  options: ChartOptions;
  size: ChartSize;
}

function withIds(rows: Omit<ChartSeriesRow, 'id'>[]): ChartSeriesRow[] {
  const seen = new Map<string, number>();
  return rows.map(row => {
    const base = `${row.name ?? ''}|${row.range ?? ''}`;
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return {...row, id: count ? `${base}#${count}` : base};
  });
}

function useSlideChartState() {
  const engine = useEngine();
  const pushed = useEngineValue('docs:charts:state', args => (args[0] as SlideChartState | null) ?? null, null);
  const [state, setState] = useState<SlideChartState | null>(pushed);
  const refresh = useCallback(() => void engine.client.host<SlideChartState | null>('chartsState').then(setState), [engine]);
  useEffect(() => setState(pushed), [pushed]);
  useEffect(refresh, [refresh]);
  return [state, setState, refresh] as const;
}

function useSlideChartAdapter(state: SlideChartState | null, setState: (next: SlideChartState) => void, refresh: () => void): ChartAdapter {
  const engine = useEngine();
  const run = useCommandRunner();
  const {trans} = useTrans();
  const catalogue = useFontCatalogue();
  const fonts = useMemo(() => catalogue.list.map(font => font.name), [catalogue]);

  return useMemo<ChartAdapter>(() => {
    const apply = (changes: Record<string, unknown>) =>
      void engine.client.host<SlideChartState | null>('chartsApply', changes).then(next => {
        if (next) setState(next);
      });
    const after = (promise: Promise<unknown>) => void promise.then(refresh);
    return {
      chart: state ? {...state, series: withIds(state.series)} : null,
      fonts,
      setType: type => {
        if (COMBO_CHART_TYPES.includes(type) && (state?.series.length ?? 0) < 2) {
          toast.danger(message('A combo chart needs at least two series'));
          return;
        }
        after(engine.client.host('chartsChangeType', type));
      },
      setHeading: visible => apply({heading: visible, title: trans(message('Chart title'))}),
      setTitle: text => after(engine.client.host('chartsSetTitle', text)),
      setFormat: (format: Partial<ChartHeadingFormat>) => apply({format}),
      setLegend: visible => apply({legend: visible}),
      setBackground: color => apply({background: color}),
      setBorder: color => apply({border: color}),
      setSeriesColor: (index, color) => apply({seriesColor: {index, color}}),
      data: {
        removeSeries: index => after(engine.client.host('chartsRemoveSeries', index)),
        moveSeries: (from, to) => after(engine.client.host('chartsMoveSeries', from, to)),
        editData: () => run('charts.edit-data'),
      },
    };
  }, [engine, fonts, refresh, run, setState, state, trans]);
}

export function SlideChartPanel() {
  const engine = useEngine();
  const scope = usePanelScope();
  const run = useCommandRunner();
  const [state, setState, refresh] = useSlideChartState();
  const adapter = useSlideChartAdapter(state, setState, refresh);
  const host = (method: string, ...args: unknown[]) =>
    void engine.client.host<SlideChartState | null>(method, ...args).then(next => {
      if (next) setState(next);
    });
  return (
    <ChartPanel
      adapter={adapter}
      empty={<Trans message="Select a chart to see its settings." />}
      extra={
        state ? (
          <ChartMoreOptions
            kind={state.kind}
            type={state.type}
            locked={state.locked}
            options={state.options}
            stylesEvent="docs:charts:styles"
            actions={{
              display: (what, ...args) => host('chartsDisplay', what, args),
              settings: changes => host('chartsSettings', changes),
              view3d: changes => host('chartsView3d', changes),
              style: name => host('chartsSetStyle', name),
              axisSettings: () => run('charts.axis-settings'),
            }}
          >
            <ChartSizeGroup size={state.size} onChange={changes => host('chartsSize', changes)} />
            <ChartActionRow icon={<TuneIcon size="sm" />} data-chart-format-options="" onClick={() => run('object.format-options')}>
              <Trans message="Format options" />
            </ChartActionRow>
          </ChartMoreOptions>
        ) : null
      }
      onClose={() => {
        scope?.close();
        engine.focus();
      }}
    />
  );
}
