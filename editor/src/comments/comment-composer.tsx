import {type HTMLAttributes, ReactNode} from 'react';
import clsx from 'clsx';
import {Avatar, Button, FIELD_FILL} from '../ui';
import {message, MessageDescriptor, Trans, useTrans} from '../i18n';
import {deferred} from '../shell/deferred';
import {avatarIdentity, useComposerOpenFlag, useSelf} from './store';
import {SelectionIcon} from '@drime-docs/icons';

export const COMPOSER_CARD = 'rounded-2xl border p-5';
export const COMPOSER_INSET = 'p-6';
const INNER_RADIUS = 'rounded-[10px]';

export type ComposerVariant = 'panel' | 'floating' | 'inline';

export const COMPOSER_MIN_HEIGHT: Record<ComposerVariant, number> = {panel: 40, floating: 60, inline: 20};

export interface CommentComposerProps {
  variant?: ComposerVariant;
  placeholder?: MessageDescriptor;
  initialValue?: string;
  submitLabel?: MessageDescriptor;
  autoFocus?: boolean;
  focusToken?: number | null;
  context?: ReactNode;
  onValueChange?: (value: string) => void;
  onSubmit: (text: string) => void;
  onCancel?: () => void;
}

interface FrameProps extends HTMLAttributes<HTMLDivElement> {
  variant: ComposerVariant;
  context?: ReactNode;
  actions: ReactNode;
  children: ReactNode;
}

export function ComposerFrame({variant, context, actions, children, ...props}: FrameProps) {
  return (
    <div className="text-main" data-engine-focus="keep" {...props}>
      {variant === 'floating' && <ComposerAuthor />}
      <div className={clsx('docs-field-within', INNER_RADIUS, FIELD_FILL, variant === 'inline' ? 'px-10 pb-6 pt-8' : 'px-12 pb-8 pt-10')} data-docs-composer-field>
        {context && <div className="mb-6">{context}</div>}
        {children}
      </div>
      {actions}
    </div>
  );
}

interface ActionsProps {
  submitLabel: MessageDescriptor;
  canSubmit?: boolean;
  onSubmit?: () => void;
  onCancel?: () => void;
}

export function ComposerActions({submitLabel, canSubmit, onSubmit, onCancel}: ActionsProps) {
  return (
    <div className="mt-6 flex items-center justify-end gap-6">
      {onCancel && (
        <Button variant="text" size="xs" radius={INNER_RADIUS} onMouseDown={event => event.preventDefault()} onClick={onCancel}>
          <Trans message="Cancel" />
        </Button>
      )}
      <Button
        variant="flat"
        color="primary"
        size="xs"
        radius={INNER_RADIUS}
        className="min-w-[64px] justify-center font-semibold"
        data-docs-comment-send
        disabled={!canSubmit}
        onMouseDown={event => event.preventDefault()}
        onClick={onSubmit}
      >
        <Trans {...submitLabel} />
      </Button>
    </div>
  );
}

function ComposerPlaceholder({variant = 'inline', placeholder = message('Add a comment'), submitLabel = message('Post'), context, onCancel}: CommentComposerProps) {
  const {trans} = useTrans();
  useComposerOpenFlag(variant === 'floating');
  return (
    <ComposerFrame variant={variant} context={context} actions={<ComposerActions submitLabel={submitLabel} onCancel={onCancel} />}>
      <div className="text-[14px] leading-[20px] text-muted" style={{minHeight: COMPOSER_MIN_HEIGHT[variant]}}>
        {trans(placeholder)}
      </div>
    </ComposerFrame>
  );
}

export const CommentComposer = deferred(() => import('./mentions-composer').then(module => module.MentionsComposer), ComposerPlaceholder);

function ComposerAuthor() {
  const self = useSelf();
  if (!self.name) return null;
  return (
    <div className="flex min-w-0 items-center gap-10 pb-6" data-docs-composer-author>
      <Avatar size="sm" src={self.avatar} fallback="initials" {...avatarIdentity(self.name, self.email)} />
      <span className="min-w-0 truncate text-[13px] font-semibold">{self.name}</span>
    </div>
  );
}

export function AnchorChip({children}: {children: ReactNode}) {
  return (
    <span className="inline-flex max-w-full items-center gap-6 rounded-lg bg-fg-base/6 py-4 pl-8 pr-10 text-xs font-medium text-muted dark:bg-fg-base/10">
      <SelectionIcon size={13} />
      <span className="min-w-0 truncate">{children}</span>
    </span>
  );
}
