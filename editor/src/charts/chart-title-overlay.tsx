import {useCallback, useState} from 'react';
import {useEngine, useEngineValue} from '../engine/engine-context';
import {ChartTitleField, type ChartTitleFrame} from './chart-title-field';

function frameKey(frame: ChartTitleFrame | null) {
  return frame?.titleSelected ? JSON.stringify([frame.title, frame.chartRect?.left, frame.chartRect?.top]) : '';
}

export function ChartTitleOverlay() {
  const engine = useEngine();
  const frame = useEngineValue<ChartTitleFrame | null>('docs:charts:frame', args => (args[0] as ChartTitleFrame) ?? null, null);
  const [dismissed, setDismissed] = useState('');
  const key = frameKey(frame);
  const area = useCallback(() => engine.frame()?.getBoundingClientRect(), [engine]);

  return (
    <ChartTitleField
      frame={key && key !== dismissed ? frame : null}
      area={area}
      onCommit={text => {
        setDismissed(key);
        void engine.client.host('chartsSetTitle', text).then(() => engine.focus());
      }}
      onCancel={() => {
        setDismissed(key);
        engine.focus();
      }}
    />
  );
}
