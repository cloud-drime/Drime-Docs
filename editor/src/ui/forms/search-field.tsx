import {KeyboardEvent, Ref, useRef} from 'react';
import clsx from 'clsx';
import {message, useTrans} from '../../i18n';
import {CloseIcon, SearchIcon} from '../icons/kit-icons';
import {mergeRefs} from '../utils';
import {FIELD_FILL, FIELD_FILL_HOVER, FIELD_FOCUS_WITHIN} from './field-style';

export interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  size?: 'sm' | 'md';
  className?: string;
  autoFocus?: boolean;
  inputRef?: Ref<HTMLInputElement>;
  inputTestId?: string;
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
  onBlur?: () => void;
}

export function SearchField({value, onChange, placeholder, size = 'md', className, autoFocus, inputRef, inputTestId, onKeyDown, onBlur}: SearchFieldProps) {
  const {trans} = useTrans();
  const input = useRef<HTMLInputElement | null>(null);
  const small = size === 'sm';
  const hint = placeholder ?? trans(message('Search'));
  return (
    <div
      className={clsx(
        'group relative flex flex-shrink-0 items-center text-main transition-colors duration-150',
        FIELD_FILL,
        FIELD_FILL_HOVER,
        FIELD_FOCUS_WITHIN,
        small ? 'h-32 rounded-[10px]' : 'h-40 rounded-xl',
        className,
      )}
    >
      <SearchIcon
        className={clsx(
          'pointer-events-none absolute text-muted transition-colors group-focus-within:text-main',
          small ? 'left-10 !h-16 !w-16' : 'left-12 !h-18 !w-18',
        )}
      />
      <input
        ref={mergeRefs(input, inputRef)}
        type="search"
        data-testid={inputTestId}
        autoFocus={autoFocus}
        value={value}
        placeholder={hint}
        aria-label={hint}
        onChange={event => onChange(event.target.value)}
        onKeyDown={onKeyDown}
        onBlur={onBlur}
        className={clsx(
          'h-full w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:appearance-none',
          small ? 'pl-32 pr-30' : 'pl-38 pr-36',
        )}
      />
      {value && (
        <button
          type="button"
          aria-label={trans(message('Clear search'))}
          onMouseDown={event => event.preventDefault()}
          onClick={() => {
            onChange('');
            input.current?.focus();
          }}
          className={clsx(
            'absolute flex items-center justify-center rounded-md text-muted transition-colors hover:bg-hover hover:text-main',
            small ? 'right-6 h-20 w-20' : 'right-8 h-24 w-24',
          )}
        >
          <CloseIcon className="!h-14 !w-14" />
        </button>
      )}
    </div>
  );
}
