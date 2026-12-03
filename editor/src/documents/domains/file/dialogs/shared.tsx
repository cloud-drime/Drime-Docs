import clsx from 'clsx';
import {CheckIcon} from '@drime-docs/icons';
import {type MessageDescriptor, Trans} from '../../../../i18n';
import {Button, Dialog, DialogBody, DialogFooter, DialogHeader, useDialogContext} from '../../../../ui';

export {PasswordField} from '../../../../shell/file/password-field';

export interface AlertAction {
  value: string;
  label: MessageDescriptor;
  primary?: boolean;
}

interface AlertProps {
  title: MessageDescriptor;
  text: MessageDescriptor;
  actions: AlertAction[];
}

export function AlertDialog({title, text, actions}: AlertProps) {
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
      </DialogBody>
      <DialogFooter>
        {actions.map(action => (
          <Button key={action.value} variant={action.primary ? 'flat' : 'outline'} color={action.primary ? 'primary' : undefined} onClick={() => close(action.value)}>
            <Trans {...action.label} />
          </Button>
        ))}
      </DialogFooter>
    </Dialog>
  );
}

export interface Choice<T extends string> {
  value: T;
  label: MessageDescriptor;
  description?: MessageDescriptor;
}

export function ChoiceList<T extends string>({value, onChange, options, disabled}: {value: T; onChange: (value: T) => void; options: Choice<T>[]; disabled?: boolean}) {
  return (
    <div role="radiogroup" className="flex flex-col gap-2">
      {options.map(option => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled}
            className={clsx('flex min-h-40 w-full items-center gap-10 rounded-lg px-10 py-6 text-left text-sm text-main disabled:opacity-50', active ? 'bg-selected' : 'enabled:hover:bg-hover')}
            onClick={() => onChange(option.value)}
          >
            <span className="min-w-0 flex-auto">
              <span className="block">
                <Trans {...option.label} />
              </span>
              {option.description && (
                <span className="block text-xs text-muted">
                  <Trans {...option.description} />
                </span>
              )}
            </span>
            {active && <CheckIcon size="sm" className="flex-shrink-0" />}
          </button>
        );
      })}
    </div>
  );
}
