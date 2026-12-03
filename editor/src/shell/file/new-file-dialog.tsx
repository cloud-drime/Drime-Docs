import {useState} from 'react';
import {type MessageDescriptor, Trans, useTrans} from '../../i18n';
import {Button, Dialog, DialogBody, DialogFooter, DialogHeader, TextField, useDialogContext} from '../../ui';

export interface NewFileDialogProps {
  title: MessageDescriptor;
  defaultName: MessageDescriptor;
}

export function NewFileDialog({title, defaultName}: NewFileDialogProps) {
  const {close} = useDialogContext();
  const {trans} = useTrans();
  const [name, setName] = useState(() => trans(defaultName));
  const submit = () => name.trim() && close(name.trim());
  return (
    <Dialog size="w-[420px]">
      <DialogHeader>
        <Trans {...title} />
      </DialogHeader>
      <DialogBody>
        <TextField
          label={<Trans message="Name" />}
          value={name}
          maxLength={200}
          autoFocus
          autoSelectText
          onChange={event => setName(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter') {
              event.preventDefault();
              submit();
            }
          }}
        />
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" disabled={!name.trim()} onClick={submit}>
          <Trans message="Create" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
