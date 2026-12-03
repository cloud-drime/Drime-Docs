import {cmd, sep} from '../../../commands/command';
import {Trans} from '../../../i18n';
import {ToolButton, ToolMenu} from '../../../shell/toolbar/toolbar-kit';
import {useCanEditData} from './data-state';

const NODES = [
  cmd('data.filter-toggle'),
  cmd('data.filter-clear'),
  cmd('data.filter-reapply'),
  sep,
  cmd('data.filter-by-value'),
  cmd('data.filter-by-fill'),
  cmd('data.filter-by-font'),
  sep,
  cmd('data.sort-range-asc'),
  cmd('data.sort-range-desc'),
  cmd('data.sort-custom'),
  sep,
  cmd('data.slicer'),
];

export function FilterTool() {
  const editable = useCanEditData();
  return (
    <div className="flex items-center">
      <ToolButton id="data.filter-toggle" />
      <ToolMenu name="data.filter" label={<Trans message="Filter options" />} trigger={null} width={300} disabled={!editable} nodes={NODES} />
    </div>
  );
}
