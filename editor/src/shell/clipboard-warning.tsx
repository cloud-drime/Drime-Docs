import React, {useState} from 'react';
import {Trans} from '../i18n';
import {Button, Checkbox, Dialog, DialogBody, DialogFooter, DialogHeader, useDialogContext, useModifierNames} from '../ui';

const HIDE_KEY = 'docs.hideCopyWarning';

export function copyWarningHidden() {
  try {
    return localStorage.getItem(HIDE_KEY) === '1';
  } catch {
    return false;
  }
}

export function CopyWarningDialog() {
  const {close} = useDialogContext();
  const [dontShow, setDontShow] = useState(false);
  const finish = () => {
    if (dontShow) {
      try {
        localStorage.setItem(HIDE_KEY, '1');
      } catch {}
    }
    close(true);
  };
  const {mod} = useModifierNames();
  const row = (key: string, label: React.ReactNode) => (
    <div className="flex items-center gap-12">
      <kbd className="min-w-[64px] rounded-md bg-hover px-8 py-2 text-center text-xs">
        {mod} + {key}
      </kbd>
      <span className="text-sm">{label}</span>
    </div>
  );
  return (
    <Dialog size="sm">
      <DialogHeader>
        <Trans message="Copy, cut and paste actions" />
      </DialogHeader>
      <DialogBody>
        <div className="flex flex-col gap-12 text-sm">
          <p>
            <Trans message="Copy, cut and paste actions using the editor toolbar buttons and context menu actions will be performed within this editor tab only." />
          </p>
          <p>
            <Trans message="To copy or paste to or from applications outside the editor tab, use the following keyboard combinations:" />
          </p>
          {row('C', <Trans message="for copy" />)}
          {row('X', <Trans message="for cut" />)}
          {row('V', <Trans message="for paste" />)}
          <Checkbox size="sm" checked={dontShow} onChange={event => setDontShow(event.target.checked)}>
            <Trans message="Don't show this message again" />
          </Checkbox>
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="flat" color="primary" onClick={finish}>
          <Trans message="OK" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
