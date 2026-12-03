export type ButtonVariant = 'text' | 'flat' | 'outline' | 'link';
export type ButtonColor = 'primary' | 'danger' | 'chip' | 'paper' | 'white' | 'black' | null;
export type ButtonSize = '2xs' | 'xs' | 'sm' | 'md' | 'lg';

type Palette = Partial<Record<NonNullable<ButtonColor> | 'default', string>>;

const PALETTES: Record<ButtonVariant, Palette> = {
  text: {
    default: 'hover:bg-hover',
    primary: 'text-primary hover:bg-primary/4',
    danger: 'text-danger hover:bg-danger/4',
    white: 'text-white hover:bg-white/20',
  },
  flat: {
    default: 'border border-transparent bg-background hover:bg-hover',
    primary: 'border border-primary bg-primary text-on-primary hover:border-primary-dark hover:bg-primary-dark',
    danger: 'border border-danger bg-danger text-white hover:border-danger-darker hover:bg-danger-darker',
    chip: 'border border-chip bg-chip text-main hover:brightness-[.96] dark:hover:brightness-[1.15]',
    paper: 'border border-paper bg-paper text-main hover:brightness-[.96] dark:hover:brightness-[1.15]',
    white: 'border border-white bg-white text-black hover:brightness-[.96]',
  },
  outline: {
    default: 'border border-divider hover:border-fg-base/30',
    primary: 'border border-primary/50 text-primary hover:border-primary',
    danger: 'border border-danger/50 text-danger hover:border-danger',
    black: 'border border-divider text-main hover:border-fg-base/30',
    paper: 'border border-divider bg-paper hover:bg-hover',
    white: 'border border-white text-white hover:bg-white/20',
  },
  link: {
    default: 'text-main hover:underline',
    primary: 'text-primary hover:underline',
    danger: 'text-danger hover:underline',
  },
};

const DISABLED: Record<ButtonVariant, string> = {
  text: 'disabled:bg-transparent disabled:text-disabled',
  flat: 'disabled:border-transparent disabled:bg-disabled disabled:text-disabled disabled:brightness-100',
  outline: 'disabled:border-disabled-bg disabled:bg-transparent disabled:text-disabled',
  link: 'disabled:text-disabled disabled:no-underline',
};

export function buttonColorClass(variant: ButtonVariant, color: ButtonColor) {
  const palette = PALETTES[variant];
  return `${palette[color ?? 'default'] ?? palette.default} ${DISABLED[variant]}`;
}

export const BUTTON_SIZE: Record<ButtonSize, string> = {
  '2xs': 'h-30 gap-4 px-6 text-xs',
  xs: 'h-34 gap-4 px-12 text-xs',
  sm: 'h-34 gap-8 px-12 text-sm',
  md: 'h-50 gap-8 px-16 text-base',
  lg: 'h-[58px] gap-12 px-20 text-lg',
};

export const LINK_SIZE: Record<ButtonSize, string> = {
  '2xs': 'text-xs',
  xs: 'text-xs',
  sm: 'text-sm',
  md: 'text-base',
  lg: 'text-lg',
};

export const ICON_BUTTON_SIZE: Record<ButtonSize, string> = {
  '2xs': 'h-30 w-30',
  xs: 'h-34 w-34',
  sm: 'h-[38px] w-[38px]',
  md: 'h-50 w-50',
  lg: 'h-[58px] w-[58px]',
};

export const BUTTON_RADIUS: Record<ButtonSize, string> = {
  '2xs': 'rounded-xl',
  xs: 'rounded-xl',
  sm: 'rounded-xl',
  md: 'rounded-2xl',
  lg: 'rounded-[20px]',
};

export const BUTTON_BASE =
  'inline-flex flex-shrink-0 select-none appearance-none items-center justify-center whitespace-nowrap align-middle no-underline outline-none disabled:pointer-events-none disabled:cursor-default';
