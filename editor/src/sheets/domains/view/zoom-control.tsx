import {useEngineCall, useEngineValue} from '../../../engine/engine-context';
import {ZoomMenu} from '../../../shell/toolbar/zoom-menu';

export function useZoomPercent() {
  return useEngineValue('asc_onZoomChanged', args => Math.round(Number(args[0]) * 100), 100);
}

export function ZoomControl() {
  const percent = useZoomPercent();
  const call = useEngineCall();
  return <ZoomMenu percent={percent} width={160} idPrefix="view-zoom" onZoom={value => void call('asc_setZoom', value / 100)} />;
}
