import {ReactNode, useMemo, useState} from 'react';
import clsx from 'clsx';
import {Avatar, IconButton, Menu, MenuItem, MenuTrigger, Tooltip} from '../ui';
import {FormattedRelativeTime, message, Trans, useTrans} from '../i18n';
import {CheckIcon, DeleteIcon, EditIcon, MoreVertIcon} from '@drime-docs/icons';
import {CommentComposer} from './comment-composer';
import {avatarIdentity, DocComment, DocPerson, DocReply, personName, useAvatarOf, useDocPeople, useReviewHost, useUserName} from './store';

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function CommentText({text, people}: {text: string; people: DocPerson[]}) {
  const pattern = useMemo(() => {
    const names = people.map(personName).filter(Boolean).sort((a, b) => b.length - a.length);
    return names.length ? new RegExp(`@(?:${names.map(escapeRegExp).join('|')})`, 'g') : null;
  }, [people]);
  const parts: ReactNode[] = [];
  let last = 0;
  if (pattern) {
    for (const match of text.matchAll(pattern)) {
      const at = match.index ?? 0;
      if (at > last) parts.push(text.slice(last, at));
      parts.push(
        <span key={at} className="font-medium text-primary">
          {match[0]}
        </span>,
      );
      last = at + match[0].length;
    }
  }
  if (last < text.length) parts.push(text.slice(last));
  return <p className="whitespace-pre-wrap break-words text-[13px] leading-[20px] text-main">{parts}</p>;
}

export function useAuthorAvatar(userId: string): string | undefined {
  return useAvatarOf()(userId);
}

function ResolveButton({comment}: {comment: DocComment}) {
  const {trans} = useTrans();
  const host = useReviewHost();
  const label = comment.solved ? message('Reopen') : message('Resolve');
  return (
    <Tooltip label={<Trans {...label} />} delay={0} placement="top">
      <IconButton
        size="2xs"
        radius="rounded-full"
        aria-label={trans(label)}
        aria-pressed={comment.solved}
        data-docs-comment-resolve
        className={clsx('hover:text-main', comment.solved ? 'text-positive' : 'text-muted')}
        onMouseDown={event => event.preventDefault()}
        onClick={() => void host('reviewCommentResolve', {id: comment.id})}
      >
        <CheckIcon size="sm" />
      </IconButton>
    </Tooltip>
  );
}

function ActionsMenu({canEdit, canDelete, onEdit, onDelete}: {canEdit: boolean; canDelete: boolean; onEdit: () => void; onDelete: () => void}) {
  const {trans} = useTrans();
  if (!canEdit && !canDelete) return null;
  return (
    <MenuTrigger placement="bottom-end" onItemSelected={value => (value === 'edit' ? onEdit() : onDelete())}>
      <IconButton size="2xs" radius="rounded-full" aria-label={trans(message('More'))} data-docs-comment-menu className="text-muted hover:text-main" onMouseDown={event => event.preventDefault()}>
        <MoreVertIcon size="sm" />
      </IconButton>
      <Menu>
        {canEdit && (
          <MenuItem value="edit" startIcon={<EditIcon size="sm" />}>
            <Trans message="Edit" />
          </MenuItem>
        )}
        {canDelete && (
          <MenuItem value="delete" startIcon={<DeleteIcon size="sm" />}>
            <Trans message="Delete" />
          </MenuItem>
        )}
      </Menu>
    </MenuTrigger>
  );
}

function Actions({children}: {children: ReactNode}) {
  return (
    <div className="-my-4 -mr-6 flex flex-shrink-0 items-center" onClick={event => event.stopPropagation()}>
      {children}
    </div>
  );
}

function AuthorLine({name, time, solved}: {name: string; time: number | null; solved?: boolean}) {
  return (
    <div className="flex min-w-0 flex-auto items-baseline gap-6">
      <span className="min-w-0 truncate text-[13px] font-semibold text-main">{name}</span>
      {time !== null && (
        <span className="flex-shrink-0 text-xs text-muted">
          <FormattedRelativeTime date={new Date(time)} />
        </span>
      )}
      {solved && (
        <span className="flex-shrink-0 text-[10px] uppercase tracking-wider text-positive">
          <Trans message="Resolved" />
        </span>
      )}
    </div>
  );
}

const LINE = 'absolute w-[1.5px] bg-black/[0.08] dark:bg-white/[0.08]';

function ReplyRow({comment, reply, canUse, isLast}: {comment: DocComment; reply: DocReply; canUse: boolean; isLast: boolean}) {
  const host = useReviewHost();
  const people = useDocPeople();
  const avatar = useAuthorAvatar(reply.userId);
  const [editing, setEditing] = useState(false);
  const canAct = canUse && !comment.lockUserId && (reply.editable || reply.removable);

  return (
    <div className="relative pl-[42px] pt-10" data-docs-reply={reply.index}>
      <div className={LINE} style={isLast ? {left: 15, top: 0, height: 22} : {left: 15, top: 0, bottom: 0}} />
      <div className="absolute h-[1.5px] bg-black/[0.08] dark:bg-white/[0.08]" style={{left: 15, top: 21, width: 18}} />
      <div className="relative flex min-w-0 gap-8">
        <Avatar size="sm" src={avatar} fallback="initials" {...avatarIdentity(reply.userName)} className="relative z-[1] flex-shrink-0" />
        <div className="min-w-0 flex-auto pr-4">
          <div className="flex min-w-0 items-center gap-6">
            <AuthorLine name={reply.userName} time={reply.time} />
            {canAct && !editing && (
              <Actions>
                <ActionsMenu
                  canEdit={reply.editable}
                  canDelete={reply.removable}
                  onEdit={() => setEditing(true)}
                  onDelete={() => void host('reviewReplyRemove', {id: comment.id, index: reply.index})}
                />
              </Actions>
            )}
          </div>
          {editing ? (
            <div className="mt-6" onClick={event => event.stopPropagation()}>
              <CommentComposer
                autoFocus
                initialValue={reply.text}
                submitLabel={message('Save')}
                onCancel={() => setEditing(false)}
                onSubmit={text => {
                  void host('reviewReplyEdit', {id: comment.id, index: reply.index, text});
                  setEditing(false);
                }}
              />
            </div>
          ) : (
            <div className="mt-2">
              <CommentText text={reply.text} people={people} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface ThreadProps {
  comment: DocComment;
  selected?: boolean;
  canUse: boolean;
  header?: ReactNode;
  className?: string;
  startReply?: boolean;
  onSelect?: () => void;
}

export function CommentThread({comment, selected, canUse, header, className, startReply, onSelect}: ThreadProps) {
  const {trans} = useTrans();
  const host = useReviewHost();
  const people = useDocPeople();
  const avatar = useAuthorAvatar(comment.userId);
  const lockedBy = useUserName(comment.lockUserId);
  const [editing, setEditing] = useState(false);
  const [replying, setReplying] = useState(!!startReply);
  const locked = !!comment.lockUserId;
  const canAct = canUse && !locked;
  const hasReplies = comment.replies.length > 0;

  return (
    <article
      id={`docs-comment-${comment.id}`}
      data-docs-comment={comment.id}
      aria-selected={selected}
      className={clsx(
        'relative rounded-[10px] px-14 py-12 transition-colors duration-100',
        selected ? 'bg-hover' : 'hover:bg-hover',
        onSelect && 'cursor-pointer',
        comment.solved && !selected && 'opacity-60',
        className,
      )}
      onClick={onSelect}
    >
      {header}
      <div className="relative">
        {hasReplies && <div className={LINE} style={{left: 15, top: 38, bottom: 0}} />}

        <div className="flex min-w-0 items-center gap-10">
          <Avatar size="md" src={avatar} fallback="initials" {...avatarIdentity(comment.userName)} className="relative z-[1] flex-shrink-0" />
          <AuthorLine name={comment.userName} time={comment.time} solved={comment.solved} />
          {canAct && !editing && (
            <Actions>
              <ResolveButton comment={comment} />
              <ActionsMenu canEdit={comment.editable} canDelete={comment.removable} onEdit={() => setEditing(true)} onDelete={() => void host('reviewCommentRemove', {id: comment.id})} />
            </Actions>
          )}
        </div>

        <div className="ml-[42px] mt-4">
          {comment.quote && (
            <p className="mb-4 truncate text-xs text-muted" aria-label={trans(message('Quoted text'))}>
              “{comment.quote}”
            </p>
          )}
          {editing ? (
            <div onClick={event => event.stopPropagation()}>
              <CommentComposer
                autoFocus
                initialValue={comment.text}
                submitLabel={message('Save')}
                onCancel={() => setEditing(false)}
                onSubmit={text => {
                  void host('reviewCommentEdit', {id: comment.id, text});
                  setEditing(false);
                }}
              />
            </div>
          ) : (
            <CommentText text={comment.text} people={people} />
          )}

          {canAct && !editing && !comment.solved && (
            <div className="mt-4" onClick={event => event.stopPropagation()}>
              {replying ? (
                <div className="mt-4">
                  <CommentComposer
                    autoFocus
                    placeholder={message('Reply…')}
                    submitLabel={message('Reply')}
                    onCancel={() => setReplying(false)}
                    onSubmit={text => {
                      void host('reviewReplyAdd', {id: comment.id, text});
                      setReplying(false);
                    }}
                  />
                </div>
              ) : (
                <button type="button" className="text-xs font-medium text-muted transition-colors hover:text-main" onClick={() => setReplying(true)}>
                  <Trans message="Reply" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {comment.replies.map((reply, index) => (
        <ReplyRow key={`${reply.index}-${reply.time}`} comment={comment} reply={reply} canUse={canUse} isLast={index === comment.replies.length - 1} />
      ))}

      {locked && (
        <div className="ml-[42px] mt-8 text-xs text-muted">
          <Trans message=":name is editing this comment" values={{name: lockedBy || trans(message('Someone'))}} />
        </div>
      )}
    </article>
  );
}
