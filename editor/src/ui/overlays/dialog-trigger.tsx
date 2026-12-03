import {
  Children,
  cloneElement,
  isValidElement,
  MouseEvent,
  ReactElement,
  ReactNode,
  RefObject,
  useCallback,
  useId,
  useLayoutEffect,
  useMemo,
} from 'react';
import {FloatingFocusManager, FloatingPortal, OffsetOptions, Placement, VirtualElement} from '@floating-ui/react';
import {mergeRefs, useControllableState} from '../utils';
import {DialogContext, DialogContextValue} from './dialog-context';
import {ModalLayer} from './modal-layer';
import {usePortalRoot} from './portal-root';
import {usePopover} from './use-popover';

interface SharedProps<T> {
  children: ReactNode;
  isOpen?: boolean;
  defaultIsOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  onClose?: (value?: T) => void;
  isDismissable?: boolean;
  triggerRef?: RefObject<Element | VirtualElement | null>;
  moveFocusToDialog?: boolean;
  returnFocusToTrigger?: boolean;
}

export type DialogTriggerProps<T = any> = SharedProps<T> &
  ({type: 'modal'} | {type: 'popover'; placement?: Placement; offset?: OffsetOptions});

type TriggerElement = ReactElement<{onClick?: (event: MouseEvent) => void}> & {ref?: unknown};

function split(children: ReactNode): [TriggerElement | null, ReactNode] {
  const elements = Children.toArray(children).filter(isValidElement);
  return elements.length > 1 ? [elements[0] as TriggerElement, elements[1]] : [null, elements[0] ?? null];
}

function useDialogState<T>({isOpen, defaultIsOpen = false, onOpenChange, onClose, isDismissable = true, returnFocusToTrigger = true}: SharedProps<T>, type: DialogContextValue['type']) {
  const [open, setOpen] = useControllableState(isOpen, defaultIsOpen, onOpenChange);
  const labelId = useId();
  const formId = useId();
  const close = useCallback(
    (value?: T) => {
      setOpen(false);
      onClose?.(value);
    },
    [setOpen, onClose],
  );
  const context = useMemo<DialogContextValue<T>>(
    () => ({type, close, isDismissable, returnFocus: returnFocusToTrigger, labelId, formId}),
    [type, close, isDismissable, returnFocusToTrigger, labelId, formId],
  );
  return {open, setOpen, close, context};
}

function withToggle(trigger: TriggerElement, toggle: () => void, extra: Record<string, unknown> = {}) {
  const own = trigger.props.onClick;
  return cloneElement(trigger, {
    ...extra,
    onClick: (event: MouseEvent) => {
      own?.(event);
      if (!event.defaultPrevented) toggle();
    },
  } as never);
}

function ModalDialogTrigger<T>(props: SharedProps<T>) {
  const [trigger, dialog] = split(props.children);
  const {open, setOpen, close, context} = useDialogState(props, 'modal');
  return (
    <>
      {trigger && withToggle(trigger, () => setOpen(!open), {'aria-haspopup': 'dialog', 'aria-expanded': open})}
      <ModalLayer open={open} onDismiss={() => close()} context={context}>
        {dialog}
      </ModalLayer>
    </>
  );
}

function PopoverDialogTrigger<T>(props: SharedProps<T> & {placement?: Placement; offset?: OffsetOptions}) {
  const {triggerRef, placement = 'bottom', offset, isDismissable = true, moveFocusToDialog = true, returnFocusToTrigger = true} = props;
  const [trigger, dialog] = split(props.children);
  const {open, setOpen, close, context} = useDialogState(props, 'popover');
  const portalRoot = usePortalRoot();
  const popover = usePopover({
    open,
    onOpenChange: next => (next ? setOpen(true) : close()),
    placement,
    offset,
    dismissable: isDismissable,
  });
  const {refs} = popover;

  useLayoutEffect(() => {
    const target = triggerRef?.current;
    if (!target) return;
    if (target instanceof Element) refs.setReference(target);
    else refs.setPositionReference(target);
  }, [open, triggerRef, refs]);

  return (
    <>
      {trigger &&
        withToggle(
          trigger,
          () => (open ? close() : setOpen(true)),
          popover.getReferenceProps({...trigger.props, ref: mergeRefs(refs.setReference, trigger.ref as never)}),
        )}
      {popover.isMounted && (
        <FloatingPortal root={portalRoot}>
          <FloatingFocusManager context={popover.context} modal={false} initialFocus={moveFocusToDialog ? 0 : -1} returnFocus={returnFocusToTrigger}>
            <div
              ref={refs.setFloating}
              style={popover.floatingStyles}
              {...popover.getFloatingProps()}
              data-status={popover.status}
              className="docs-floating z-popover outline-none"
            >
              <DialogContext.Provider value={context}>{dialog}</DialogContext.Provider>
            </div>
          </FloatingFocusManager>
        </FloatingPortal>
      )}
    </>
  );
}

export function DialogTrigger<T = any>(props: DialogTriggerProps<T>) {
  return props.type === 'modal' ? <ModalDialogTrigger {...props} /> : <PopoverDialogTrigger {...props} />;
}
