import {useEffect, useState} from 'react';
import {Trans} from '../../../i18n';
import {Radio, RadioGroup, TextField} from '../../../ui';
import {useEngine} from '../../../engine/engine-context';
import {useCommandRunner} from '../../../commands/command-context';
import {usePanelScope} from '../../../shell/panels/panel-header';
import {ChartMoreOptions, ChartPanel, ChartSizeGroup, OptionGroup} from '../../../charts';
import {type SheetsChartState, useChartState, useSheetsChartAdapter} from './chart-adapter';

const ANCHOR = {absolute: 0, oneCell: 1, twoCell: 2};

function MoreOptions({state, refresh}: {state: SheetsChartState; refresh: () => void}) {
  const engine = useEngine();
  const run = useCommandRunner();
  const [alt, setAlt] = useState(state.alt);
  useEffect(() => setAlt(state.alt), [state.alt]);
  const image = (changes: Record<string, unknown>) => void engine.client.host('chartsImage', changes).then(refresh);
  return (
    <ChartMoreOptions
      kind={state.kind}
      type={state.type}
      locked={state.locked}
      options={state.options}
      stylesEvent="cell:charts:styles"
      actions={{
        display: (what, ...args) => void engine.client.host('chartsDisplay', what, args).then(refresh),
        settings: changes => void engine.client.host('chartsSettings', changes).then(refresh),
        view3d: changes => void engine.client.host('chartsView3d', changes).then(refresh),
        style: name => void engine.client.host('chartsImage', {style: name}),
        axisSettings: () => run('charts.axis-settings'),
        seriesTypes: () => run('charts.series-types'),
      }}
    >
      <ChartSizeGroup size={state.size} onChange={image} />
      <OptionGroup title={<Trans message="Cell snapping" />}>
        <RadioGroup orientation="vertical">
          <Radio name="chart-anchor" checked={state.anchor === ANCHOR.twoCell} onChange={() => image({anchor: ANCHOR.twoCell})}>
            <Trans message="Move and size with cells" />
          </Radio>
          <Radio name="chart-anchor" checked={state.anchor === ANCHOR.oneCell} onChange={() => image({anchor: ANCHOR.oneCell})}>
            <Trans message="Move but don't size with cells" />
          </Radio>
          <Radio name="chart-anchor" checked={state.anchor === ANCHOR.absolute} onChange={() => image({anchor: ANCHOR.absolute})}>
            <Trans message="Don't move or size with cells" />
          </Radio>
        </RadioGroup>
      </OptionGroup>
      <OptionGroup title={<Trans message="Alternative text" />}>
        <TextField
          label={<Trans message="Title" />}
          value={alt.title}
          onChange={event => setAlt(current => ({...current, title: event.target.value}))}
          onBlur={() => alt.title !== state.alt.title && image({altTitle: alt.title})}
        />
        <TextField
          label={<Trans message="Description" />}
          inputElementType="textarea"
          rows={3}
          value={alt.description}
          onChange={event => setAlt(current => ({...current, description: event.target.value}))}
          onBlur={() => alt.description !== state.alt.description && image({altDescription: alt.description})}
        />
      </OptionGroup>
    </ChartMoreOptions>
  );
}

export function SheetsChartPanel() {
  const engine = useEngine();
  const scope = usePanelScope();
  const [state, setState, refresh] = useChartState();
  const adapter = useSheetsChartAdapter(state, setState, refresh);
  useEffect(() => {
    engine.store.set('cell:charts:panel', true);
    return () => engine.store.set('cell:charts:panel', false);
  }, [engine]);
  return (
    <ChartPanel
      adapter={adapter}
      empty={<Trans message="Select a chart to see its settings." />}
      extra={state ? <MoreOptions state={state} refresh={refresh} /> : null}
      onClose={() => {
        if (adapter.data.picker?.active) adapter.data.picker.cancel();
        scope?.close();
        engine.focus();
      }}
    />
  );
}
