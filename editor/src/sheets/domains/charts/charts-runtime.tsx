import {useEffect, useRef} from 'react';
import {useEngineValue} from '../../../engine/engine-context';
import {useCommandRunner, useEditorMode} from '../../../commands/command-context';
import {ChartTitleOverlay} from '../../../charts/chart-title-overlay';
import {useExtensionsBusy} from '../../../shell/editor-extensions';
import {usePhone} from '../../../shell/responsive';

interface ChartSelection {
  selected?: boolean;
  picking?: boolean;
  sparkline?: boolean;
  id?: string | number;
}

export function ChartsRuntime() {
  const run = useCommandRunner();
  const mode = useEditorMode();
  const selection = useEngineValue<ChartSelection | null>('cell:charts:selection', args => (args[0] as ChartSelection) ?? null, null);
  const chartOpen = useEngineValue('cell:charts:panel', args => !!args[0], false);
  const sparklineOpen = useEngineValue('cell:sparkline:panel', args => !!args[0], false);
  const opened = useRef({chart: false, sparkline: false});
  const extensionsBusy = useExtensionsBusy();
  const heldBack = useRef<{id: string | number | undefined} | null>(null);
  // On a phone the panel would cover the chart, so it opens from the chart's menu only.
  const phone = usePhone();

  useEffect(() => {
    if (mode === 'view' || !selection || phone) return;
    if (!selection.selected || (heldBack.current && heldBack.current.id !== selection.id)) heldBack.current = null;
    if (selection.selected && extensionsBusy) heldBack.current = {id: selection.id};
    if (selection.selected && !chartOpen && !heldBack.current) {
      opened.current.chart = true;
      run('charts.settings');
    } else if (!selection.selected && !selection.picking && chartOpen && opened.current.chart) {
      opened.current.chart = false;
      run('charts.settings');
    }
    if (selection.sparkline && !sparklineOpen && !selection.selected) {
      opened.current.sparkline = true;
      run('charts.sparkline-settings');
    } else if (!selection.sparkline && sparklineOpen && opened.current.sparkline) {
      opened.current.sparkline = false;
      run('charts.sparkline-settings');
    }
  }, [selection, mode, phone]);

  return mode === 'view' ? null : <ChartTitleOverlay />;
}
