import type {ComponentType} from 'react';
import {lazyComponent} from '../shell/deferred';
import type {DrawingAdapter} from './drawing-adapter';

type AdapterPanel = ComponentType<{adapter: DrawingAdapter}>;

function bound(adapter: DrawingAdapter, load: () => Promise<AdapterPanel>) {
  return lazyComponent(() =>
    load().then(
      Panel =>
        function DrawingPanel() {
          return <Panel adapter={adapter} />;
        },
    ),
  );
}

export function drawingPanels(adapter: DrawingAdapter) {
  return {
    image: bound(adapter, () => import('./panels/image-panel').then(module => module.ImagePanel)),
    shape: bound(adapter, () => import('./panels/shape-panel').then(module => module.ShapePanel)),
    textart: bound(adapter, () => import('./panels/textart-panel').then(module => module.TextArtPanel)),
  };
}
