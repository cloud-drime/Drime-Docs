import {useState} from 'react';
import {Dialog, DialogBody, DialogHeader, TextField, useDialogContext} from '../../../../ui';
import {Trans} from '../../../../i18n';
import {DialogActions} from '../ui';

export function FieldDialog({initial}: {initial: string}) {
  const {close} = useDialogContext();
  const [value, setValue] = useState(initial);
  const code = value.trim();
  return (
    <Dialog size="md">
      <DialogHeader>
        <Trans message="Field" />
      </DialogHeader>
      <DialogBody>
        <TextField
          label={<Trans message="Field codes" />}
          description={<Trans message='Example: TIME \@ "dddd, MMMM d, yyyy"' />}
          value={value}
          autoFocus
          autoComplete="off"
          spellCheck={false}
          onChange={event => setValue(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter' && code) close(code);
          }}
        />
      </DialogBody>
      <DialogActions disabled={!code} onConfirm={() => close(code)} />
    </Dialog>
  );
}
