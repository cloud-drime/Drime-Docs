import {Trans} from '../../../i18n';
import {sep} from '../../../commands/command';
import {useEngineCall, useEngineValue} from '../../../engine/engine-context';
import {OptionRow} from '../../../shell/menus/option-row';
import {ZoomMenu} from '../../../shell/toolbar/zoom-menu';

const FIT_WIDTH = 1;

export function ZoomControl() {
  const percent = useEngineValue('asc_onZoomChange', args => Number(args[0]), 100);
  const fitWidth = useEngineValue('asc_onZoomChange', args => args[1] === FIT_WIDTH, false);
  const call = useEngineCall();
  return (
    <ZoomMenu
      percent={percent}
      selected={fitWidth ? null : percent}
      width={208}
      idPrefix="home-zoom"
      onZoom={value => void call('zoom', value)}
      lead={[
        {
          type: 'custom',
          id: 'home-zoom-fit',
          render: close => (
            <OptionRow
              label={<Trans message="Fit page width" />}
              checked={fitWidth}
              onSelect={() => {
                close();
                void call('zoomFitToWidth');
              }}
            />
          ),
        },
        sep,
      ]}
    />
  );
}
