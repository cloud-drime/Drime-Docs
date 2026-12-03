import {ComponentPropsWithoutRef, createContext, ReactNode, SyntheticEvent, useContext, useState} from 'react';
import clsx from 'clsx';
import * as RadixDialog from '@radix-ui/react-dialog';
import {message, useTrans} from '../../i18n';
import {IconButton} from '../buttons/icon-button';
import {CloseIcon} from '../icons/kit-icons';
import {useDialogContext} from './dialog-context';
import {PortalRootProvider} from './portal-root';
import {useScrollFade} from './use-scroll-fade';

type NamedSize = '2xs' | 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
export type DialogSize = NamedSize | 'auto' | (string & {});

const WIDTHS: Record<NamedSize | 'auto', string> = {
  '2xs': 'w-256',
  xs: 'w-320',
  sm: 'w-384',
  md: 'w-440',
  lg: 'w-620',
  xl: 'w-780',
  '2xl': 'w-850',
  auto: '',
};

type Scale = 'compact' | 'small' | 'regular';

function scaleOf(size: DialogSize): Scale {
  if (size === '2xs' || size === 'xs') return 'compact';
  if (size === 'sm') return 'small';
  return 'regular';
}

const ScaleContext = createContext<Scale>('regular');

export interface DialogProps extends Omit<ComponentPropsWithoutRef<'div'>, 'role'> {
  size?: DialogSize;
  background?: string;
  radius?: string;
  role?: 'dialog' | 'alertdialog';
}

export function Dialog({size = 'md', background = 'bg-paper', radius, className, role = 'dialog', children, ...props}: DialogProps) {
  const {type, isDismissable, returnFocus, labelId, close} = useDialogContext();
  const {trans} = useTrans();
  const [portalRoot, setPortalRoot] = useState<HTMLDivElement | null>(null);
  const modal = type === 'modal';
  const panel = clsx(
    'flex max-h-[90vh] max-w-[calc(100vw-32px)] flex-col overflow-hidden border border-divider text-main shadow-2xl outline-none',
    background,
    size in WIDTHS ? WIDTHS[size as NamedSize] : size,
    radius ?? (modal ? 'rounded-[28px]' : 'rounded-[20px]'),
    className,
  );
  const content = <ScaleContext.Provider value={scaleOf(size)}>{children}</ScaleContext.Provider>;

  if (!modal) {
    return (
      <div role={role} aria-labelledby={labelId || undefined} {...props} className={panel}>
        {content}
      </div>
    );
  }

  const guard = (event: Event | SyntheticEvent) => {
    if (!isDismissable) event.preventDefault();
  };

  return (
    <RadixDialog.Content
      asChild
      role={role}
      aria-describedby={undefined}
      onEscapeKeyDown={guard}
      onPointerDownOutside={guard}
      onCloseAutoFocus={event => {
        if (!returnFocus) event.preventDefault();
      }}
    >
      <div ref={setPortalRoot} className="docs-dialog relative outline-none">
        <div {...props} className={panel}>
          <PortalRootProvider value={portalRoot}>{content}</PortalRootProvider>
        </div>
        {isDismissable && (
          <button
            type="button"
            data-dialog-dismiss
            aria-label={trans(message('Close'))}
            onClick={() => close()}
            className="group absolute -right-52 top-0 z-10 flex h-40 w-40 items-center justify-center overflow-hidden rounded-full bg-paper text-main shadow-md outline-none focus-visible:ring-2 focus-visible:ring-primary/40 max-lg:right-8 max-lg:top-8 max-lg:shadow-none"
          >
            <span aria-hidden className="absolute inset-0 transition-colors group-hover:bg-fg-base/[0.10] group-active:bg-fg-base/[0.16]" />
            <CloseIcon size="md" className="relative" />
          </button>
        )}
      </div>
    </RadixDialog.Content>
  );
}

const HEADER_PADDING: Record<Scale, string> = {compact: 'px-16 pt-16', small: 'px-22 pt-22', regular: 'px-28 pt-26'};
const HEADER_TITLE: Record<Scale, string> = {
  compact: 'text-sm leading-5',
  small: 'text-base leading-6',
  regular: 'text-xl leading-7',
};
const POPOVER_HEADER_PADDING: Record<Scale, string> = {compact: 'px-14 py-4', small: 'px-18 py-4', regular: 'px-24 py-6'};

export interface DialogHeaderProps {
  children: ReactNode;
  className?: string;
  hideDismissButton?: boolean;
  showDivider?: boolean;
  startAdornment?: ReactNode;
  actions?: ReactNode;
}

export function DialogHeader({children, className, hideDismissButton, showDivider, startAdornment, actions}: DialogHeaderProps) {
  const {type, labelId, isDismissable, close} = useDialogContext();
  const {trans} = useTrans();
  const scale = useContext(ScaleContext);
  const modal = type === 'modal';
  const title = (
    <h2 {...(modal ? {} : {id: labelId})} className={clsx('min-w-0 font-semibold opacity-90', modal ? HEADER_TITLE[scale] : scale === 'compact' ? 'text-xs leading-5' : 'text-sm leading-5')}>
      {children}
    </h2>
  );
  return (
    <div
      className={clsx(
        'flex flex-shrink-0 items-center justify-between gap-10 text-main',
        modal ? HEADER_PADDING[scale] : POPOVER_HEADER_PADDING[scale],
        showDivider && 'border-b border-divider pb-16',
        className,
      )}
    >
      {startAdornment}
      {modal ? <RadixDialog.Title asChild>{title}</RadixDialog.Title> : title}
      {actions}
      {!modal && isDismissable && !hideDismissButton && (
        <IconButton size="xs" aria-label={trans(message('Close'))} className="-mr-8 ml-auto text-muted" onClick={() => close()}>
          <CloseIcon />
        </IconButton>
      )}
    </div>
  );
}

const BODY_PADDING: Record<Scale, string> = {compact: 'px-16 pt-8 pb-14', small: 'px-22 pt-10 pb-18', regular: 'px-28 pt-12 pb-20'};
const POPOVER_BODY_PADDING: Record<Scale, string> = {compact: 'p-14', small: 'p-18', regular: 'px-24 py-20'};

export interface DialogBodyProps extends ComponentPropsWithoutRef<'div'> {
  padding?: string;
}

export function DialogBody({padding, className, children, ...props}: DialogBodyProps) {
  const {type} = useDialogContext();
  const scale = useContext(ScaleContext);
  const fade = useScrollFade<HTMLDivElement>();
  return (
    <div
      ref={fade}
      {...props}
      className={clsx(
        'docs-scrollbar docs-scroll-fade flex-auto overflow-y-auto overflow-x-hidden overscroll-contain text-sm',
        padding ?? (type === 'modal' ? BODY_PADDING[scale] : POPOVER_BODY_PADDING[scale]),
        className,
      )}
    >
      {children}
    </div>
  );
}

const FOOTER_PADDING: Record<Scale, string> = {compact: 'px-16 py-14', small: 'px-22 py-18', regular: 'px-28 py-20'};

export interface DialogFooterProps {
  children?: ReactNode;
  startAction?: ReactNode;
  dividerTop?: boolean;
  padding?: string;
  className?: string;
}

export function DialogFooter({children, startAction, dividerTop, padding, className}: DialogFooterProps) {
  const scale = useContext(ScaleContext);
  return (
    <div className={clsx('flex flex-shrink-0 items-center gap-10', padding ?? FOOTER_PADDING[scale], dividerTop && 'border-t border-divider', className)}>
      {startAction}
      <div className="ml-auto flex flex-wrap items-center justify-end gap-10">{children}</div>
    </div>
  );
}
