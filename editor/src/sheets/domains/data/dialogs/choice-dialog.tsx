import {useState} from 'react';
import {type MessageDescriptor, Trans} from '../../../../i18n';
import {Button, Dialog, DialogBody, DialogFooter, DialogHeader, TextField, useDialogContext} from '../../../../ui';

export interface ChoiceDialogProps {
  title: MessageDescriptor;
  text: MessageDescriptor;
  choices: {value: string; label: MessageDescriptor; primary?: boolean}[];
}

export function ChoiceDialog({title, text, choices}: ChoiceDialogProps) {
  const {close} = useDialogContext();
  return (
    <Dialog size="w-[480px]">
      <DialogHeader>
        <Trans {...title} />
      </DialogHeader>
      <DialogBody>
        <p className="text-sm text-main">
          <Trans {...text} />
        </p>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        {choices.map(choice => (
          <Button key={choice.value} variant={choice.primary ? 'flat' : 'outline'} color={choice.primary ? 'primary' : undefined} onClick={() => close(choice.value)}>
            <Trans {...choice.label} />
          </Button>
        ))}
      </DialogFooter>
    </Dialog>
  );
}

export interface PasswordDialogProps {
  title: MessageDescriptor;
  text?: MessageDescriptor;
  confirm: MessageDescriptor;
  repeat?: boolean;
  optional?: boolean;
}

export function PasswordDialog({title, text, confirm, repeat, optional}: PasswordDialogProps) {
  const {close} = useDialogContext();
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const mismatch = !!repeat && !!again && again !== password;
  const ready = (optional || !!password) && (!repeat || again === password);
  const submit = () => ready && close(password);
  return (
    <Dialog size="w-[420px]">
      <DialogHeader>
        <Trans {...title} />
      </DialogHeader>
      <DialogBody className="flex flex-col gap-12">
        {text && (
          <p className="text-sm text-muted">
            <Trans {...text} />
          </p>
        )}
        <TextField
          type="password"
          autoFocus
          autoComplete="new-password"
          label={<Trans message="Password" />}
          description={optional ? <Trans message="Optional" /> : undefined}
          maxLength={255}
          value={password}
          onChange={event => setPassword(event.target.value)}
          onKeyDown={event => event.key === 'Enter' && !repeat && submit()}
        />
        {repeat && (
          <TextField
            type="password"
            autoComplete="new-password"
            label={<Trans message="Repeat the password" />}
            maxLength={255}
            value={again}
            invalid={mismatch}
            errorMessage={mismatch ? <Trans message="The passwords do not match." /> : undefined}
            onChange={event => setAgain(event.target.value)}
            onKeyDown={event => event.key === 'Enter' && submit()}
          />
        )}
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" disabled={!ready} onClick={submit}>
          <Trans {...confirm} />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
