import {useState} from 'react';
import {message, Trans} from '../../../../i18n';
import {Button, Dialog, DialogBody, DialogFooter, DialogHeader, useDialogContext} from '../../../../ui';
import {ChoiceList, PasswordField} from './shared';

const MAX_FILE_PASSWORD = 255;
const MAX_RESTRICTION_PASSWORD = 15;

export function SetPasswordDialog() {
  const {close} = useDialogContext();
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [mismatch, setMismatch] = useState(false);
  const submit = () => {
    if (!password) return;
    if (password !== repeat) {
      setMismatch(true);
      return;
    }
    close(password);
  };
  return (
    <Dialog size="w-[440px]">
      <DialogHeader>
        <Trans message="Set a password" />
      </DialogHeader>
      <DialogBody>
        <p className="mb-14 text-sm text-main">
          <Trans message="Anyone who opens this document will need the password." />
        </p>
        <div className="flex flex-col gap-12">
          <PasswordField label={<Trans message="Password" />} value={password} onChange={setPassword} maxLength={MAX_FILE_PASSWORD} autoFocus onEnter={submit} />
          <PasswordField
            label={<Trans message="Repeat the password" />}
            value={repeat}
            onChange={value => {
              setRepeat(value);
              setMismatch(false);
            }}
            maxLength={MAX_FILE_PASSWORD}
            onEnter={submit}
            errorMessage={mismatch ? <Trans message="The two passwords are not the same." /> : undefined}
          />
        </div>
        <p className="mt-14 text-xs text-muted">
          <Trans message="Keep this password somewhere safe. If you lose it, the document cannot be recovered." />
        </p>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" disabled={!password || !repeat} onClick={submit}>
          <Trans message="Set password" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

export type ProtectionMode = 'ReadOnly' | 'Forms' | 'TrackedChanges' | 'Comments';

export function ProtectDocumentDialog() {
  const {close} = useDialogContext();
  const [mode, setMode] = useState<ProtectionMode>('ReadOnly');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [mismatch, setMismatch] = useState(false);
  const tooLong = password.length > MAX_RESTRICTION_PASSWORD;

  const submit = () => {
    if (tooLong) return;
    if (password !== repeat) {
      setMismatch(true);
      return;
    }
    close({mode, password});
  };

  return (
    <Dialog size="w-[460px]">
      <DialogHeader>
        <Trans message="Restrict editing" />
      </DialogHeader>
      <DialogBody>
        <p className="mb-8 text-sm font-medium text-main">
          <Trans message="What people can do in this document" />
        </p>
        <ChoiceList<ProtectionMode>
          value={mode}
          onChange={setMode}
          options={[
            {value: 'ReadOnly', label: message('Read only'), description: message('No changes can be made.')},
            {value: 'Forms', label: message('Fill in forms'), description: message('Only form fields can be changed.')},
            {value: 'TrackedChanges', label: message('Tracked changes'), description: message('Every change is recorded for review.')},
            {value: 'Comments', label: message('Comments'), description: message('Only comments can be added.')},
          ]}
        />
        <div className="mt-16 flex flex-col gap-12">
          <PasswordField
            label={<Trans message="Password (optional)" />}
            value={password}
            onChange={setPassword}
            maxLength={MAX_RESTRICTION_PASSWORD}
            errorMessage={tooLong ? <Trans message="The password can be 15 characters at most." /> : undefined}
          />
          <PasswordField
            label={<Trans message="Repeat the password" />}
            value={repeat}
            onChange={value => {
              setRepeat(value);
              setMismatch(false);
            }}
            maxLength={MAX_RESTRICTION_PASSWORD}
            errorMessage={mismatch ? <Trans message="The two passwords are not the same." /> : undefined}
          />
        </div>
        <p className="mt-14 text-xs text-muted">
          <Trans message="Keep this password somewhere safe. If you lose it, the restriction cannot be removed." />
        </p>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" disabled={tooLong} onClick={submit}>
          <Trans message="Restrict" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

export function UnlockDialog() {
  const {close} = useDialogContext();
  const [password, setPassword] = useState('');
  const submit = () => close(password);
  return (
    <Dialog size="w-[420px]">
      <DialogHeader>
        <Trans message="Remove the restriction" />
      </DialogHeader>
      <DialogBody>
        <PasswordField label={<Trans message="Password" />} value={password} onChange={setPassword} maxLength={MAX_RESTRICTION_PASSWORD} autoFocus onEnter={submit} />
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" disabled={!password} onClick={submit}>
          <Trans message="Remove" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
