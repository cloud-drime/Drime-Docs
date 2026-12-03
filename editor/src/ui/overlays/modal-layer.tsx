import {ReactNode} from 'react';
import * as RadixDialog from '@radix-ui/react-dialog';
import {DialogContext, DialogContextValue} from './dialog-context';

interface ModalLayerProps {
  open: boolean;
  onDismiss: () => void;
  context: DialogContextValue;
  children: ReactNode;
}

export function ModalLayer({open, onDismiss, context, children}: ModalLayerProps) {
  return (
    <RadixDialog.Root
      open={open}
      onOpenChange={next => {
        if (!next) onDismiss();
      }}
    >
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="docs-dialog-overlay fixed inset-0 z-modal grid place-items-center overflow-y-auto bg-black/20 p-16">
          <DialogContext.Provider value={context}>{children}</DialogContext.Provider>
        </RadixDialog.Overlay>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
