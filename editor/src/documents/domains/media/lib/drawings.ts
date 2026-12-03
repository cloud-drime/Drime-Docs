import type {DrawingAdapter} from '../../../../media/drawing-adapter';
import {applyImage} from './apply';
import {useSelectedDrawing} from './selection';

export const DOC_DRAWINGS: DrawingAdapter = {
  useDrawing: useSelectedDrawing,
  apply: applyImage,
  wrap: true,
  fitMargins: true,
};
