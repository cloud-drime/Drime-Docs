import {deferred, lazyComponent} from '../../../shell/deferred';
import {drawingPanels} from '../../../media/drawing-panels';
import {SLIDE_DRAWINGS} from './selection';

export const TextArtPanel = drawingPanels(SLIDE_DRAWINGS).textart;

export const LazyColorPicker = deferred(() => import('../../../shell/color/color-picker').then(module => module.ColorPicker), () => <div className="h-[266px] w-[264px]" />);

export const ShapePickerBody = deferred(() => import('./shape-picker').then(module => module.ShapePicker), () => <div className="h-[296px] w-[312px]" />);

export const FormatOptionsPanel = lazyComponent(() => import('./format-panel').then(module => module.FormatOptionsPanel));
