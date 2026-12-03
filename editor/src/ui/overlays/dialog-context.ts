import {createContext, useContext} from 'react';

export type DialogType = 'modal' | 'popover';

export interface DialogContextValue<T = any> {
  type: DialogType;
  close: (value?: T) => void;
  isDismissable: boolean;
  returnFocus: boolean;
  labelId: string;
  formId: string;
}

export const DialogContext = createContext<DialogContextValue>({
  type: 'modal',
  close: () => {},
  isDismissable: true,
  returnFocus: true,
  labelId: '',
  formId: '',
});

export function useDialogContext<T = any>(): DialogContextValue<T> {
  return useContext(DialogContext);
}
