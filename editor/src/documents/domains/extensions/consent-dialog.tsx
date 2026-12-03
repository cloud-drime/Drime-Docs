import {type MessageDescriptor, Trans} from '../../../i18n';
import {Button, Dialog, DialogBody, DialogFooter, DialogHeader, useDialogContext} from '../../../ui';

export type ConsentChoice = 'run' | 'review' | 'cancel';

export interface ConsentProps {
  title: MessageDescriptor;
  text: MessageDescriptor;
  names: string[];
  runLabel: MessageDescriptor;
}

export function ConsentDialog({title, text, names, runLabel}: ConsentProps) {
  const {close} = useDialogContext();
  return (
    <Dialog size="w-[460px]" role="alertdialog">
      <DialogHeader hideDismissButton>
        <Trans {...title} />
      </DialogHeader>
      <DialogBody>
        <p className="text-sm text-main">
          <Trans {...text} />
        </p>
        {names.length > 0 && (
          <ul className="mt-12 flex flex-col gap-4 rounded-xl bg-alt px-12 py-10 text-sm text-main">
            {names.map((name, index) => (
              <li key={index} className="truncate">
                {name}
              </li>
            ))}
          </ul>
        )}
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close('cancel' satisfies ConsentChoice)}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="outline" onClick={() => close('review' satisfies ConsentChoice)}>
          <Trans message="Review code" />
        </Button>
        <Button variant="flat" color="primary" onClick={() => close('run' satisfies ConsentChoice)}>
          <Trans {...runLabel} />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
