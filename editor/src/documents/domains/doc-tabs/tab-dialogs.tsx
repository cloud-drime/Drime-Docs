import {FormEvent, useState} from 'react';
import clsx from 'clsx';
import {message, Trans, useTrans} from '../../../i18n';
import {Button, Dialog, DialogBody, DialogFooter, DialogHeader, TextField, useDialogContext} from '../../../ui';

const EMOJI = [
  '📄', '📝', '📌', '📎', '📚', '📖', '🗂️', '📁', '🗒️', '✅', '⭐', '🔥',
  '💡', '🎯', '🚀', '🧭', '🗺️', '📅', '⏰', '📊', '📈', '💬', '❓', '❗',
  '🎲', '⚔️', '🛡️', '🐉', '🧙', '🏰', '🌲', '❄️', '🌊', '☀️', '🌙', '⚡',
  '🐾', '🐺', '🦊', '🐇', '🐻', '🦅', '🍀', '🌸', '🎨', '🎵', '🎬', '🧪',
  '💼', '🏠', '✈️', '🍽️', '🛒', '💰', '🔒', '🔧', '❤️', '💚', '💙', '💜',
];

export function RenameTabDialog({initial}: {initial: string}) {
  const {close} = useDialogContext();
  const {trans} = useTrans();
  const [value, setValue] = useState(initial);
  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    if (value.trim()) close(value.trim());
  };
  return (
    <Dialog size="sm">
      <DialogHeader>
        <Trans message="Rename tab" />
      </DialogHeader>
      <DialogBody>
        <form onSubmit={submit}>
          <TextField
            autoFocus
            value={value}
            maxLength={120}
            aria-label={trans(message('Tab name'))}
            onFocus={event => event.target.select()}
            onChange={event => setValue(event.target.value)}
          />
        </form>
      </DialogBody>
      <DialogFooter>
        <Button variant="text" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" disabled={!value.trim()} onClick={() => submit()}>
          <Trans message="Rename" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

export function TabEmojiDialog({current}: {current: string | null}) {
  const {close} = useDialogContext();
  const {trans} = useTrans();
  return (
    <Dialog size="sm">
      <DialogHeader>
        <Trans message="Choose emoji" />
      </DialogHeader>
      <DialogBody>
        <div role="listbox" aria-label={trans(message('Choose emoji'))} className="grid grid-cols-8 gap-4">
          {EMOJI.map(emoji => (
            <button
              key={emoji}
              type="button"
              role="option"
              aria-selected={emoji === current}
              className={clsx('flex h-36 items-center justify-center rounded-lg text-xl', emoji === current ? 'bg-selected' : 'hover:bg-hover')}
              onClick={() => close(emoji)}
            >
              {emoji}
            </button>
          ))}
        </div>
      </DialogBody>
      <DialogFooter
        startAction={
          current ? (
            <Button variant="text" onClick={() => close('')}>
              <Trans message="Remove emoji" />
            </Button>
          ) : undefined
        }
      >
        <Button variant="text" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
