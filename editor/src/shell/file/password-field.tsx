import {ReactNode, useState} from 'react';
import {HideIcon, ShowIcon} from '@drime-docs/icons';
import {IconButton, TextField} from '../../ui';
import {message, useTrans} from '../../i18n';

export function PasswordField({
  label,
  value,
  onChange,
  maxLength,
  autoFocus,
  errorMessage,
  onEnter,
}: {
  label: ReactNode;
  value: string;
  onChange: (value: string) => void;
  maxLength?: number;
  autoFocus?: boolean;
  errorMessage?: ReactNode;
  onEnter?: () => void;
}) {
  const {trans} = useTrans();
  const [visible, setVisible] = useState(false);
  return (
    <TextField
      label={label}
      type={visible ? 'text' : 'password'}
      value={value}
      autoFocus={autoFocus}
      maxLength={maxLength}
      autoComplete="new-password"
      errorMessage={errorMessage}
      invalid={!!errorMessage}
      onChange={event => onChange(event.target.value)}
      onKeyDown={event => {
        if (event.key === 'Enter' && onEnter) {
          event.preventDefault();
          onEnter();
        }
      }}
      endAdornment={
        <IconButton size="xs" aria-label={trans(visible ? message('Hide password') : message('Show password'))} onClick={() => setVisible(!visible)}>
          {visible ? <HideIcon size={18} /> : <ShowIcon size={18} />}
        </IconButton>
      }
    />
  );
}
