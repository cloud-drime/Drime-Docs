import {ChartIcon} from '@drime-docs/icons';
import {Trans} from '../../../i18n';
import {useCommand, useCommandRunner} from '../../../commands/command-context';
import {LazyChartPicker} from '../../../charts/lazy-chart-picker';
import {ToolDropdown} from '../../../shell/toolbar/toolbar-kit';

export function ChartGallery({close}: {close: () => void}) {
  const run = useCommandRunner();
  return (
    <LazyChartPicker
      onPick={type => {
        close();
        run('insert.chart', type);
      }}
      onRecommended={() => {
        close();
        run('insert.chart-recommended');
      }}
    />
  );
}

export function InsertChartTool() {
  const {enabled} = useCommand('insert.chart');
  return (
    <ToolDropdown label={<Trans message="Insert chart" />} name="insert.chart" disabled={!enabled} trigger={<ChartIcon size="sm" />}>
      {close => <ChartGallery close={close} />}
    </ToolDropdown>
  );
}
