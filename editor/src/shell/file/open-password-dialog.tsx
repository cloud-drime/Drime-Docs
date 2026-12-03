import {useState} from 'react';
import {Trans} from '../../i18n';
import {Button, Dialog, DialogBody, DialogFooter, DialogHeader, useDialogContext} from '../../ui';
import {PasswordField} from './password-field';

export function OpenPasswordDialog({retry}: {retry: boolean}) {
  const {close} = useDialogContext();
  const [password, setPassword] = useState('');
  const submit = () => password && close(password);
  return (
    <Dialog size="w-[420px]">
      <DialogHeader hideDismissButton>
        <Trans message="This document is protected" />
      </DialogHeader>
      <DialogBody>
        <p className="mb-14 text-sm text-main">
          <Trans message="Enter the password to open it." />
        </p>
        <PasswordField
          label={<Trans message="Password" />}
          value={password}
          onChange={setPassword}
          onEnter={submit}
          autoFocus
          errorMessage={retry ? <Trans message="That password is not correct." /> : undefined}
        />
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close(null)}>
          <Trans message="Leave document" />
        </Button>
        <Button variant="flat" color="primary" disabled={!password} onClick={submit}>
          <Trans message="Open" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
