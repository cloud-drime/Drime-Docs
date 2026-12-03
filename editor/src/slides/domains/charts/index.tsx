import {useEffect} from 'react';
import {ChartIcon, GraphIcon, TuneIcon} from '@drime-docs/icons';
import {message, useTrans} from '../../../i18n';
import {type MenuNode, cmd, sep, type OfficeCommand} from '../../../commands/command';
import {useEngine} from '../../../engine/engine-context';
import {lazyComponent, lazyModule} from '../../../shell/deferred';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {MenuRows} from '../../../shell/menus/menu-rows';
import {ChartTitleOverlay} from '../../../charts/chart-title-overlay';
import type {SlidesDomain} from '../domain';
import {useEditing} from '../slide-state';
import {useSlideObject} from '../objects/selection';

const axisDialog = lazyModule(() => import('../../../charts/axis-settings-dialog').then(module => module.AxisSettingsDialog));
const SlideChartPanel = lazyComponent(() => import('./chart-panel').then(module => module.SlideChartPanel));

function useChartSelected() {
  return useSlideObject(object => object?.kind === 'chart');
}

function useChartEditable() {
  const editable = useSlideObject(object => object?.kind === 'chart' && !object.locked);
  const editing = useEditing();
  return {enabled: editable && editing};
}

const COMMANDS: OfficeCommand[] = [
  {
    id: 'charts.edit-data',
    label: message('Edit data'),
    icon: <ChartIcon size="sm" />,
    edits: true,
    upstream: 'ChartSettings.setEditData',
    useCommandState: useChartEditable,
    run: ({engine}) => void engine.client.host('chartsEditData'),
  },
  {
    id: 'charts.settings',
    label: message('Chart settings'),
    icon: <TuneIcon size="sm" />,
    edits: true,
    upstream: 'RightMenu.onRightMenuOpen',
    useCommandState: useChartEditable,
    run: ({open}) => open('panel:chart'),
  },
  {
    id: 'charts.axis-settings',
    label: message('Axis settings'),
    icon: <GraphIcon size="sm" />,
    edits: true,
    upstream: 'ChartSettingsAdvanced.fillVProps',
    useCommandState: useChartEditable,
    run: async ({engine}) => void openEngineDialog(engine, await axisDialog(), {}),
  },
];

const CHART_ROWS: MenuNode[] = [sep, cmd('charts.edit-data'), cmd('charts.settings')];

function ChartMenuRows({close}: {close: () => void}) {
  return useChartSelected() ? <MenuRows nodes={CHART_ROWS} close={close} /> : null;
}

function SlidesChartsRuntime() {
  const engine = useEngine();
  const {trans} = useTrans();
  useEffect(() => {
    void engine.client.host('frameEditorLabels', {chart: trans(message('Chart data')), ole: trans(message('Spreadsheet')), close: trans(message('Close'))}).catch(() => {});
  }, [engine, trans]);
  return <ChartTitleOverlay />;
}

export const chartsDomain: SlidesDomain = {
  commands: COMMANDS,
  subscriptions: [],
  panels: {chart: SlideChartPanel},
  menus: {object: [{type: 'custom', id: 'charts.menu', render: close => <ChartMenuRows close={close} />}]},
  runtime: SlidesChartsRuntime,
  preload: () => [axisDialog, SlideChartPanel].forEach(part => part.preload()),
};
