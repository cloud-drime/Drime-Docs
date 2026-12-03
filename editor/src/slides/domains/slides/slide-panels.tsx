import {Trans} from '../../../i18n';
import {useEngine} from '../../../engine/engine-context';
import {PanelFrame} from '../../../shell/panels/panel-frame';
import {LayoutGrid} from './layout-grid';

export function LayoutPanel() {
  const engine = useEngine();
  return (
    <PanelFrame title={<Trans message="Layout" />}>
      <div className="docs-scrollbar min-h-0 flex-auto overflow-y-auto p-16">
        <LayoutGrid columns={2} onPick={layout => void engine.client.host('slideApplyLayout', layout.index)} />
      </div>
    </PanelFrame>
  );
}
