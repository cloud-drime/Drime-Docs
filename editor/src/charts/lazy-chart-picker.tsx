import {deferred} from '../shell/deferred';

export const LazyChartPicker = deferred(() => import('./chart-picker').then(module => module.ChartPicker), () => <div className="h-[420px] w-[160px]" />);
