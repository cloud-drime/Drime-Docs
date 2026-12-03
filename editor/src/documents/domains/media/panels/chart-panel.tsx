import {useCallback, useEffect, useMemo, useState} from 'react';
import {message, Trans, useTrans} from '../../../../i18n';
import {Checkbox, toast} from '../../../../ui';
import {useEngine, useEngineValue} from '../../../../engine/engine-context';
import {useCommandRunner} from '../../../../commands/command-context';
import {usePanelScope} from '../../../../shell/panels/panel-header';
import {type ChartAdapter, type ChartHeadingFormat, type ChartModel, ChartPanel as SharedChartPanel, COMBO_CHART_TYPES} from '../../../../charts';
import {WRAP} from '../../../../media/constants';
import {applyImage} from '../lib/apply';
import {cmToMm, mmToCm} from '../../../../media/wire';
import {useSelectedDrawing} from '../lib/selection';
import {FieldRow, GalleryTile, IconAction, NumField, Section, TextAction} from '../../../../media/parts';
import {LockIcon, UnlockIcon} from '@drime-docs/icons';
import {AdvancedLink, useRatioDraft, WrapSection} from '../../../../media/panels/shared';

interface DrawingState {
  type: number;
  style: unknown;
  severalStyles: boolean;
  width: number;
  height: number;
  lockAspect: boolean;
  locked: boolean;
  view3d: {rotX: number; rotY: number; rightAngle: boolean; perspective: number; depth: number; height: number | null} | null;
}

interface StylePreview {
  name: unknown;
  image: string;
}

interface EngineChartState extends Omit<ChartModel, 'series'> {
  series: {name: string | null; color: string | null; range: string | null}[];
}

function toModel(state: EngineChartState): ChartModel {
  const seen = new Map<string, number>();
  return {
    ...state,
    series: state.series.map(row => {
      const base = `${row.name ?? ''}|${row.range ?? ''}`;
      const count = seen.get(base) ?? 0;
      seen.set(base, count + 1);
      return {...row, id: count ? `${base}#${count}` : base};
    }),
  };
}

function useDocChartAdapter(): ChartAdapter {
  const engine = useEngine();
  const drawing = useSelectedDrawing();
  const run = useCommandRunner();
  const {trans} = useTrans();
  const [state, setState] = useState<EngineChartState | null>(null);
  const [fonts, setFonts] = useState<string[]>([]);
  const hasChart = !!drawing?.ChartProperties;

  const refresh = useCallback(() => {
    void engine.client.host<EngineChartState | null>('chartsState').then(setState);
  }, [engine]);

  useEffect(() => {
    if (hasChart) refresh();
    else setState(null);
  }, [hasChart, drawing, refresh]);

  useEffect(() => {
    void engine.client.host<{name: string}[]>('mediaFontList').then(list => setFonts((list ?? []).map(font => font.name)));
  }, [engine]);

  return useMemo<ChartAdapter>(() => {
    const apply = (changes: Record<string, unknown>) =>
      void engine.client.host<EngineChartState | null>('chartsApply', changes).then(next => {
        if (next) setState(next);
      });
    const after = (promise: Promise<unknown>) => void promise.then(refresh);
    return {
      chart: state ? toModel(state) : null,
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
        editData: () => run('media.edit-chart-data'),
      },
    };
  }, [engine, fonts, refresh, run, state, trans]);
}

function useDrawingState(hasChart: boolean) {
  const engine = useEngine();
  const drawing = useSelectedDrawing();
  const [state, setState] = useState<DrawingState | null>(null);
  useEffect(() => {
    if (!hasChart) return;
    let cancelled = false;
    void engine.client.host<DrawingState | null>('mediaChartState').then(next => {
      if (!cancelled) setState(next);
    });
    return () => {
      cancelled = true;
    };
  }, [engine, hasChart, drawing]);
  const refresh = () => void engine.client.host<DrawingState | null>('mediaChartState').then(setState);
  return [state, refresh] as const;
}

function ThreeD({view, locked, apply}: {view: NonNullable<DrawingState['view3d']>; locked: boolean; apply: (changes: Record<string, unknown>) => void}) {
  return (
    <Section title={<Trans message="3D rotation" />}>
      <FieldRow label={<Trans message="X rotation" />}>
        <NumField value={view.rotX} unit="°" min={0} max={359.9} step={10} decimals={1} disabled={locked} width="w-[88px]" onChange={rotX => apply({rotX})} />
      </FieldRow>
      <FieldRow label={<Trans message="Y rotation" />}>
        <NumField value={view.rotY} unit="°" min={-90} max={90} step={10} decimals={1} disabled={locked} width="w-[88px]" onChange={rotY => apply({rotY})} />
      </FieldRow>
      <FieldRow label={<Trans message="Perspective" />}>
        <NumField value={view.perspective} unit="°" min={0.1} max={100} step={5} decimals={1} disabled={locked || view.rightAngle} width="w-[88px]" onChange={perspective => apply({perspective})} />
      </FieldRow>
      <Checkbox checked={!!view.rightAngle} disabled={locked} onChange={event => apply({rightAngle: event.target.checked})}>
        <Trans message="Right-angle axes" />
      </Checkbox>
      <Checkbox checked={view.height === null} disabled={locked} onChange={event => apply({height: event.target.checked ? null : 100})}>
        <Trans message="Autoscale" />
      </Checkbox>
      <FieldRow label={<Trans message="Depth (% of base)" />}>
        <NumField value={view.depth} unit="%" min={20} max={2000} step={10} decimals={0} disabled={locked} width="w-[88px]" onChange={depth => apply({depth})} />
      </FieldRow>
      {view.height !== null && (
        <FieldRow label={<Trans message="Height (% of base)" />}>
          <NumField value={view.height} unit="%" min={5} max={500} step={10} decimals={0} disabled={locked} width="w-[88px]" onChange={height => apply({height})} />
        </FieldRow>
      )}
      <TextAction disabled={locked} onClick={() => apply({rotX: 20, rotY: 15})}>
        <Trans message="Default rotation" />
      </TextAction>
    </Section>
  );
}

function ChartStyles({state, refresh}: {state: DrawingState; refresh: () => void}) {
  const engine = useEngine();
  const {trans} = useTrans();
  const [styles, setStyles] = useState<StylePreview[]>([]);
  const stale = useEngineValue('docs:media:chart-styles-stale', args => args[0] as number, 0);
  const update = useEngineValue('docs:media:chart-styles', args => args[0] as StylePreview[] | undefined, undefined);
  const chartType = state.type;

  useEffect(() => {
    if (chartType === undefined || chartType === null || chartType < 0 || COMBO_CHART_TYPES.includes(chartType)) return;
    let cancelled = false;
    void engine.client.host<StylePreview[]>('mediaChartStylePreviews', chartType).then(list => {
      if (cancelled) return;
      setStyles(list);
      void engine.client.host('mediaChartGeneratePreviews', chartType, state.style);
    });
    return () => {
      cancelled = true;
    };
  }, [engine, chartType, stale]);

  useEffect(() => {
    if (!update?.length) return;
    setStyles(current => current.map(style => update.find(item => item.name === style.name) ?? style));
  }, [update]);

  if (!styles.length || COMBO_CHART_TYPES.includes(state.type) || state.severalStyles) return null;
  return (
    <Section title={<Trans message="Chart styles" />}>
      <div className="grid grid-cols-4 gap-6">
        {styles.map(style => (
          <GalleryTile
            key={String(style.name)}
            label={trans(message('Style :n', {values: {n: String(style.name)}}))}
            size={56}
            active={style.name === state.style}
            disabled={state.locked}
            onClick={() => {
              void engine.client.host('mediaChartSetStyle', style.name);
              refresh();
            }}
          >
            {style.image ? <img src={style.image} alt="" className="h-full w-full rounded-md object-cover" draggable={false} /> : <span className="h-40 w-40 rounded-lg border border-divider" />}
          </GalleryTile>
        ))}
      </div>
    </Section>
  );
}

function DocChartExtras({hasChart}: {hasChart: boolean}) {
  const engine = useEngine();
  const drawing = useSelectedDrawing();
  const [state, refresh] = useDrawingState(hasChart);
  const ratio = useRatioDraft(state?.width ?? 0, state?.height ?? 0);
  if (!drawing || !state) return null;
  const locked = state.locked;
  const setSize = (width: number, height: number) => void applyImage(engine, {Width: width, Height: height, ResetCrop: false});
  return (
    <>
      <Section title={<Trans message="Size" />}>
        <div className="flex items-end gap-6">
          <NumField
            label={<Trans message="Width" />}
            value={mmToCm(state.width)}
            unit="cm"
            min={0}
            max={55.88}
            disabled={locked}
            onChange={cm => setSize(cmToMm(cm), state.lockAspect && ratio ? cmToMm(cm) / ratio : state.height)}
          />
          <NumField
            label={<Trans message="Height" />}
            value={mmToCm(state.height)}
            unit="cm"
            min={0}
            max={55.88}
            disabled={locked}
            onChange={cm => setSize(state.lockAspect ? cmToMm(cm) * ratio : state.width, cmToMm(cm))}
          />
          <IconAction
            label={message('Constant proportions')}
            active={state.lockAspect}
            disabled={locked}
            onClick={() => {
              void applyImage(engine, {LockAspect: !state.lockAspect});
              refresh();
            }}
          >
            {state.lockAspect ? <LockIcon size="sm" /> : <UnlockIcon size="sm" />}
          </IconAction>
        </div>
      </Section>
      <ChartStyles state={state} refresh={refresh} />
      {state.view3d && (
        <ThreeD
          view={state.view3d}
          locked={locked}
          apply={changes => {
            void engine.client.host('mediaChartSetView3d', changes);
            refresh();
          }}
        />
      )}
      <WrapSection drawing={{...drawing, WrappingStyle: drawing.WrappingStyle ?? WRAP.Inline}} locked={locked} />
      <AdvancedLink disabled={locked} />
    </>
  );
}

export function ChartPanel() {
  const engine = useEngine();
  const scope = usePanelScope();
  const adapter = useDocChartAdapter();
  const drawing = useSelectedDrawing();
  const hasChart = !!drawing?.ChartProperties;
  return (
    <SharedChartPanel
      adapter={adapter}
      empty={<Trans message="Select a chart to see its settings." />}
      extra={hasChart ? <DocChartExtras hasChart={hasChart} /> : null}
      onClose={() => {
        scope?.close();
        engine.focus();
      }}
    />
  );
}
