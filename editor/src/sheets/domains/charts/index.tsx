import {ActivityIcon, CategoryIcon, ChartIcon, GraphIcon, StarIcon, TuneIcon} from '@drime-docs/icons';
import {message} from '../../../i18n';
import {toast} from '../../../ui';
import {cmd, type MenuNode, type OfficeCommand} from '../../../commands/command';
import {useEditorMode} from '../../../commands/command-context';
import {lazyComponent, lazyModule} from '../../../shell/deferred';
import {openEngineDialog} from '../../../shell/engine-dialog';
import type {SheetsDomain} from '../domain';
import {chartError, type EngineResult} from './chart-errors';
import {ChartsRuntime} from './charts-runtime';
import {ChartGallery, InsertChartTool} from './insert-chart';
import {LazyChartPicker} from '../../../charts/lazy-chart-picker';

const chartDialogs = lazyModule(() => import('./chart-dialogs'));
const sparklines = lazyModule(() => import('./sparklines'));
const SheetsChartPanel = lazyComponent(() => import('./chart-panel').then(module => module.SheetsChartPanel));
const SparklinePanel = lazyComponent(() => sparklines().then(module => module.SparklinePanel));

const useCanEdit = () => ({enabled: useEditorMode() !== 'view'});

const COMMANDS: OfficeCommand[] = [
  {
    id: 'insert.chart',
    label: message('Chart'),
    icon: <ChartIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onSelectChart',
    useCommandState: useCanEdit,
    run: ({engine}, value) =>
      void engine.client.host<EngineResult>('chartsInsert', Number(value ?? 0)).then(result => {
        if (result && !result.ok) toast.danger(chartError(result.error));
      }),
  },
  {
    id: 'insert.chart-recommended',
    label: message('Recommended charts'),
    icon: <StarIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onChartRecommendedClick',
    useCommandState: useCanEdit,
    run: async ({engine}) =>
      void openEngineDialog<object, EngineResult>(engine, (await chartDialogs()).RecommendedChartsDialog, {}).then(result => {
        if (result && !result.ok) toast.danger(chartError(result.error));
      }),
  },
  {
    id: 'charts.axis-settings',
    label: message('Axis settings'),
    icon: <GraphIcon size="sm" />,
    edits: true,
    upstream: 'ChartSettingsDlg.fillVProps',
    useCommandState: useCanEdit,
    run: async ({engine}) => void openEngineDialog(engine, (await chartDialogs()).AxisSettingsDialog, {}),
  },
  {
    id: 'charts.series-types',
    label: message('Series chart types'),
    icon: <CategoryIcon size="sm" />,
    edits: true,
    upstream: 'ChartTypeDialog.updateSeriesList',
    useCommandState: useCanEdit,
    run: async ({engine}) => void openEngineDialog(engine, (await chartDialogs()).SeriesTypesDialog, {}),
  },
  {
    id: 'charts.settings',
    label: message('Chart settings'),
    icon: <TuneIcon size="sm" />,
    edits: true,
    upstream: 'ChartTab.onAdvancedSettings',
    useCommandState: useCanEdit,
    run: ({open}) => open('panel:chart'),
  },
  {
    id: 'insert.sparkline',
    label: message('Sparklines'),
    icon: <ActivityIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onInsertSparkline',
    useCommandState: useCanEdit,
    run: async ({engine}) => void (await sparklines()).insertSparklines(engine),
  },
  {
    id: 'charts.sparkline-settings',
    label: message('Sparkline settings'),
    icon: <TuneIcon size="sm" />,
    edits: true,
    upstream: 'SparklineTab.ChangeSettings',
    useCommandState: useCanEdit,
    run: ({open}) => open('panel:sparkline'),
  },
];

const CHART_MENU: MenuNode = {
  type: 'submenu',
  id: 'insert.chart',
  label: message('Chart'),
  icon: <ChartIcon size="sm" />,
  edits: true,
  items: [{type: 'custom', id: 'insert.chart-gallery', render: close => <ChartGallery close={close} />}],
};

export const chartsDomain: SheetsDomain = {
  commands: COMMANDS,
  subscriptions: [],
  panels: {chart: SheetsChartPanel, sparkline: SparklinePanel},
  menus: {insert: [CHART_MENU, cmd('insert.sparkline')]},
  tools: {'insert.chart': InsertChartTool},
  runtime: ChartsRuntime,
  preload: () => [chartDialogs, sparklines, SheetsChartPanel, SparklinePanel, LazyChartPicker].forEach(part => part.preload()),
};
