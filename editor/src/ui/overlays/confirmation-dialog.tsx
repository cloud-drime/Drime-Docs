import {ReactNode} from 'react';
import {Trans} from '../../i18n';
import {Button} from '../buttons/button';
import {Dialog, DialogBody, DialogFooter, DialogHeader} from './dialog';
import {useDialogContext} from './dialog-context';

export interface ConfirmationDialogProps {
  title: ReactNode;
  body: ReactNode;
  confirm: ReactNode;
  cancel?: ReactNode;
  isDanger?: boolean;
  isLoading?: boolean;
  onConfirm?: () => void;
}

export function ConfirmationDialog({title, body, confirm, cancel, isDanger, isLoading, onConfirm}: ConfirmationDialogProps) {
  const {close} = useDialogContext<boolean>();
  return (
    <Dialog size="sm" role="alertdialog">
      <DialogHeader>{title}</DialogHeader>
      <DialogBody>{body}</DialogBody>
      <DialogFooter>
        <Button variant="text" onClick={() => close(false)}>
          {cancel ?? <Trans message="Cancel" />}
        </Button>
        <Button
          variant="flat"
          color={isDanger ? 'danger' : 'primary'}
          isLoading={isLoading}
          onClick={() => (onConfirm ? onConfirm() : close(true))}
        >
          {confirm}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
