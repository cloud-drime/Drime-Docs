import {useEffect, useRef} from 'react';
import {
  autoUpdate,
  flip,
  offset,
  OffsetOptions,
  Placement,
  shift,
  size,
  useDismiss,
  useFloating,
  useInteractions,
  useRole,
  useTransitionStatus,
  UseRoleProps,
} from '@floating-ui/react';

export interface PopoverOptions {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  placement?: Placement;
  offset?: OffsetOptions;
  dismissable?: boolean;
  matchWidth?: boolean;
  role?: UseRoleProps['role'];
}

export function useCloseOnFrameFocus(open: boolean, close: () => void) {
  const latest = useRef(close);
  latest.current = close;
  useEffect(() => {
    if (!open) return;
    const onBlur = () =>
      setTimeout(() => {
        if (document.activeElement instanceof HTMLIFrameElement) latest.current();
      });
    window.addEventListener('blur', onBlur);
    return () => window.removeEventListener('blur', onBlur);
  }, [open]);
}

export function usePopover({
  open,
  onOpenChange,
  placement = 'bottom-start',
  offset: distance = 6,
  dismissable = true,
  matchWidth = false,
  role = 'dialog',
}: PopoverOptions) {
  const floating = useFloating({
    open,
    onOpenChange,
    placement,
    strategy: 'fixed',
    whileElementsMounted: autoUpdate,
    middleware: [
      offset(distance),
      flip({padding: 8}),
      shift({padding: 8}),
      size({
        padding: 8,
        apply({availableHeight, availableWidth, rects, elements}) {
          elements.floating.style.setProperty('--docs-available-height', `${Math.max(120, availableHeight)}px`);
          elements.floating.style.maxWidth = `${availableWidth}px`;
          if (matchWidth) elements.floating.style.minWidth = `${rects.reference.width}px`;
        },
      }),
    ],
  });
  const interactions = useInteractions([
    useDismiss(floating.context, {enabled: dismissable}),
    useRole(floating.context, {role}),
  ]);
  const {isMounted, status} = useTransitionStatus(floating.context, {duration: {open: 0, close: 80}});
  useCloseOnFrameFocus(open && dismissable, () => onOpenChange(false));
  return {...floating, ...interactions, isMounted, status};
}
