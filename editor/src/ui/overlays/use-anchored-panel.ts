import {autoUpdate, flip, offset, OffsetOptions, Placement, shift, size, useFloating} from '@floating-ui/react';

export const VIEWPORT_PADDING = 8;

const MIN_HEIGHT = 120;

export interface AnchoredPanelOptions {
  placement: Placement;
  fallbackPlacements?: Placement[];
  offset?: OffsetOptions;
  padding?: number;
}

export function useAnchoredPanel({placement, fallbackPlacements, offset: distance = 0, padding = VIEWPORT_PADDING}: AnchoredPanelOptions) {
  return useFloating({
    open: true,
    placement,
    strategy: 'fixed',
    transform: false,
    whileElementsMounted: autoUpdate,
    middleware: [
      offset(distance),
      flip({padding, fallbackPlacements, crossAxis: false}),
      shift({padding, crossAxis: true}),
      size({
        padding,
        apply({availableHeight, elements}) {
          const height = `${Math.max(MIN_HEIGHT, Math.floor(availableHeight))}px`;
          elements.floating.style.maxHeight = height;
          elements.floating.style.setProperty('--docs-available-height', height);
        },
      }),
    ],
  });
}
