import clsx from 'clsx';

export type FieldSize = '2xs' | 'xs' | 'sm' | 'md' | 'lg';

export const FIELD_FILL = 'bg-fg-base/6 dark:bg-fg-base/8';
export const FIELD_FILL_HOVER = 'hover:bg-fg-base/8 dark:hover:bg-fg-base/10';
export const FIELD_FOCUS = 'docs-field';
export const FIELD_FOCUS_WITHIN = 'docs-field-within';

export const FIELD_HEIGHT: Record<FieldSize, string> = {
  '2xs': 'h-24',
  xs: 'h-30',
  sm: 'h-36',
  md: 'h-42',
  lg: 'h-48',
};

export const FIELD_FONT: Record<FieldSize, string> = {
  '2xs': 'text-xs',
  xs: 'text-xs',
  sm: 'text-sm',
  md: 'text-sm',
  lg: 'text-sm',
};

export const ADORNMENT_ICON: Record<FieldSize, string> = {
  '2xs': 'icon-2xs',
  xs: 'icon-xs',
  sm: 'icon-sm',
  md: 'icon-sm',
  lg: 'icon-sm',
};

interface FieldClassOptions {
  size: FieldSize;
  invalid?: boolean;
  disabled?: boolean;
  multiline?: boolean;
}

export function fieldClassName({size, invalid, disabled, multiline}: FieldClassOptions) {
  return clsx(
    'block w-full min-w-0 appearance-none rounded-xl border text-left outline-none placeholder:text-muted',
    FIELD_FILL,
    FIELD_FONT[size],
    multiline ? 'py-10' : FIELD_HEIGHT[size],
    invalid ? 'border-danger' : clsx('border-transparent', !disabled && FIELD_FOCUS),
    disabled ? 'cursor-not-allowed text-disabled' : FIELD_FILL_HOVER,
  );
}

export const FIELD_LABEL = 'mb-4 block whitespace-nowrap text-left first-letter:capitalize';
export const FIELD_DESCRIPTION = 'pt-10 text-xs text-muted';
export const FIELD_ERROR = 'pt-10 text-xs text-danger';
