import {ComponentPropsWithoutRef, FocusEvent, forwardRef, ReactNode, Ref, useId} from 'react';
import clsx from 'clsx';
import {mergeRefs} from '../utils';
import {ADORNMENT_ICON, FIELD_DESCRIPTION, FIELD_ERROR, FIELD_FONT, FIELD_LABEL, fieldClassName, FieldSize} from './field-style';
import {useShake} from './use-shake';

export interface TextFieldProps extends Omit<ComponentPropsWithoutRef<'input'>, 'size'> {
  label?: ReactNode;
  description?: ReactNode;
  errorMessage?: ReactNode;
  invalid?: boolean;
  size?: FieldSize;
  startAdornment?: ReactNode;
  endAdornment?: ReactNode;
  inputElementType?: 'input' | 'textarea';
  rows?: number;
  inputRef?: Ref<HTMLInputElement>;
  inputClassName?: string;
  autoSelectText?: boolean;
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  {
    label,
    description,
    errorMessage,
    invalid,
    size = 'md',
    startAdornment,
    endAdornment,
    inputElementType = 'input',
    rows,
    inputRef,
    inputClassName,
    autoSelectText,
    className,
    id,
    disabled,
    onFocus,
    ...props
  },
  ref,
) {
  const ownId = useId();
  const inputId = id ?? ownId;
  const hasError = !!invalid || !!errorMessage;
  const shaking = useShake(hasError);
  const describedBy = clsx(description && `${inputId}-description`, errorMessage && `${inputId}-error`) || undefined;
  const multiline = inputElementType === 'textarea';
  const shared = {
    id: inputId,
    disabled,
    'aria-invalid': hasError || undefined,
    'aria-describedby': describedBy,
    onFocus: (event: FocusEvent<HTMLInputElement> | FocusEvent<HTMLTextAreaElement>) => {
      if (autoSelectText) event.currentTarget.select();
      onFocus?.(event as FocusEvent<HTMLInputElement>);
    },
    className: clsx(
      fieldClassName({size, invalid: hasError, disabled, multiline}),
      startAdornment ? 'pl-46' : 'pl-12',
      endAdornment ? 'pr-46' : 'pr-12',
      multiline && 'resize-none',
      inputClassName,
    ),
  };

  return (
    <div className={clsx(FIELD_FONT[size], className)}>
      {label && (
        <label htmlFor={inputId} className={clsx(FIELD_LABEL, disabled && 'text-disabled')}>
          {label}
        </label>
      )}
      <div className={clsx('relative isolate', shaking && 'docs-shake')}>
        {startAdornment && (
          <div className={clsx('pointer-events-none absolute left-0 top-0 z-10 flex h-full w-46 items-center justify-center text-muted', ADORNMENT_ICON[size])}>
            {startAdornment}
          </div>
        )}
        {multiline ? (
          <textarea
            ref={mergeRefs(ref, inputRef) as Ref<HTMLTextAreaElement>}
            rows={rows}
            {...(props as ComponentPropsWithoutRef<'textarea'>)}
            {...shared}
          />
        ) : (
          <input ref={mergeRefs(ref, inputRef)} {...props} {...shared} />
        )}
        {endAdornment && (
          <div className={clsx('absolute right-0 top-0 z-10 flex h-full min-w-46 items-center justify-center text-muted', ADORNMENT_ICON[size])}>
            {endAdornment}
          </div>
        )}
      </div>
      {description && !errorMessage && (
        <div id={`${inputId}-description`} className={FIELD_DESCRIPTION}>
          {description}
        </div>
      )}
      {errorMessage && (
        <div id={`${inputId}-error`} className={FIELD_ERROR}>
          {errorMessage}
        </div>
      )}
    </div>
  );
});
