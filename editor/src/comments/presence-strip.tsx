import {useEffect, useMemo, useRef, useState} from 'react';
import {AnimatePresence, m} from 'framer-motion';
import clsx from 'clsx';
import {avatarInitial, Button, DialogTrigger, Tooltip, useAvatarPaint} from '../ui';
import {Trans} from '../i18n';
import {LocationIcon} from '@drime-docs/icons';
import {useEngine} from '../engine/engine-context';
import {OfficePopoverSurface} from '../shell/toolbar/office-popover-surface';
import {ReviewUser, useAvatarOf, useReviewHost, useReviewState, useReviewUsers} from './store';

const MAX_VISIBLE = 4;
const SIZE = 30;
const POP = {duration: 0.25, ease: [0.34, 1.36, 0.64, 1] as [number, number, number, number]};
const RISE = {duration: 0.25, ease: [0.22, 1, 0.36, 1] as [number, number, number, number]};
const NOTICE_MS = 3200;
const SETTLE_MS = 2500;

function Face({user, avatar, size = SIZE}: {user: ReviewUser; avatar?: string; size?: number}) {
  const [failed, setFailed] = useState<string | null>(null);
  const paint = useAvatarPaint({name: user.name});
  const url = avatar && avatar !== failed ? avatar : '';
  return (
    <span
      data-docs-presence-face={url ? 'photo' : 'initials'}
      className="relative inline-flex flex-shrink-0 items-center justify-center overflow-hidden rounded-[8px] ring-2 ring-paper"
      style={{width: size, height: size, ...(url ? {boxShadow: `inset 0 0 0 2px ${user.color}`} : paint)}}
    >
      {url ? (
        <img src={url} alt="" onError={() => setFailed(url)} className="absolute inset-[2px] block rounded-[6px] object-cover" style={{width: size - 4, height: size - 4}} />
      ) : (
        <span className="select-none text-xs font-bold">{avatarInitial(user.name)}</span>
      )}
    </span>
  );
}

function PersonButton({user, avatar, self, following, canFollow}: {user: ReviewUser; avatar?: string; self: boolean; following: boolean; canFollow: boolean}) {
  const engine = useEngine();
  const host = useReviewHost();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLElement>(null);

  const openChange = (next: boolean) => {
    if (next && canFollow) void host('reviewGoToUser', user.id);
    setOpen(next);
  };

  return (
    <DialogTrigger type="popover" placement="bottom-end" offset={8} isOpen={open} onOpenChange={openChange} onClose={() => engine.focus()} triggerRef={triggerRef} moveFocusToDialog={false}>
      <Tooltip ref={triggerRef} label={self ? <Trans message=":name (you)" values={{name: user.name}} /> : user.name} placement="bottom" delay={150} offset={8} isDisabled={open}>
        <button
          type="button"
          aria-label={user.name}
          aria-expanded={open}
          data-docs-presence-user={user.id}
          disabled={self}
          className={clsx('docs-press relative flex rounded-[9px] outline-none focus-visible:ring-2 focus-visible:ring-primary/40', following && 'z-[2]')}
        >
          <Face user={user} avatar={avatar} />
        </button>
      </Tooltip>
      <OfficePopoverSurface width={260}>
        <div className={clsx('flex items-center gap-12 px-8 pt-8', canFollow ? 'pb-10' : 'pb-8')}>
          <Face user={user} avatar={avatar} size={40} />
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-main">{user.name}</div>
            <div className="text-xs text-muted">{user.view ? <Trans message="Viewing" /> : <Trans message="Editing now" />}</div>
          </div>
        </div>
        {canFollow && (
          <div className="flex items-center gap-6 px-4 pb-4">
            <Button
              variant="flat"
              color={following ? 'chip' : 'primary'}
              size="xs"
              radius="rounded-lg"
              className="flex-auto justify-center"
              data-docs-follow={user.id}
              startIcon={<LocationIcon size="xs" />}
              onClick={() => {
                setOpen(false);
                void host('reviewFollow', following ? null : user.id);
              }}
            >
              {following ? <Trans message="Stop following" /> : <Trans message="Follow" />}
            </Button>
          </div>
        )}
      </OfficePopoverSurface>
    </DialogTrigger>
  );
}

function OverflowList({
  users,
  own,
  avatarOf,
  following,
  canFollow,
}: {
  users: ReviewUser[];
  own: string | null;
  avatarOf: (id: string) => string | undefined;
  following: string | null;
  canFollow: boolean;
}) {
  const engine = useEngine();
  const host = useReviewHost();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLElement>(null);
  const hidden = users.length - MAX_VISIBLE;

  return (
    <DialogTrigger type="popover" placement="bottom-end" offset={8} isOpen={open} onOpenChange={setOpen} onClose={() => engine.focus()} triggerRef={triggerRef} moveFocusToDialog={false}>
      <Tooltip ref={triggerRef} label={<Trans message=":count people here" values={{count: users.length}} />} placement="bottom" delay={150} offset={8} isDisabled={open}>
        <button
          type="button"
          aria-expanded={open}
          data-docs-presence-more={hidden}
          className="docs-press inline-flex flex-shrink-0 items-center justify-center rounded-[8px] bg-alt text-xs font-semibold text-main ring-2 ring-paper hover:bg-hover"
          style={{width: SIZE, height: SIZE}}
        >
          +{hidden}
        </button>
      </Tooltip>
      <OfficePopoverSurface width={280}>
        {users.map(user => {
          const self = user.id === own;
          return (
            <div key={user.id} className="flex h-44 items-center gap-10 rounded-[10px] pl-6 pr-4 hover:bg-hover">
              <button
                type="button"
                disabled={self || !canFollow || user.view}
                className="flex min-w-0 flex-auto items-center gap-10 text-left text-sm text-main"
                onClick={() => {
                  setOpen(false);
                  void host('reviewGoToUser', user.id);
                }}
              >
                <Face user={user} avatar={avatarOf(user.idOriginal)} size={28} />
                <span className="truncate">{self ? <Trans message=":name (you)" values={{name: user.name}} /> : user.name}</span>
              </button>
              {!self && canFollow && !user.view && (
                <Tooltip label={following === user.id ? <Trans message="Stop following" /> : <Trans message="Follow" />} placement="bottom" delay={150}>
                  <button
                    type="button"
                    aria-pressed={following === user.id}
                    data-docs-follow={user.id}
                    className={clsx('flex h-30 w-30 flex-shrink-0 items-center justify-center rounded-lg text-muted', following === user.id ? 'bg-selected text-main' : 'hover:bg-selected hover:text-main')}
                    onClick={() => {
                      setOpen(false);
                      void host('reviewFollow', following === user.id ? null : user.id);
                    }}
                  >
                    <LocationIcon size="sm" />
                  </button>
                </Tooltip>
              )}
            </div>
          );
        })}
      </OfficePopoverSurface>
    </DialogTrigger>
  );
}

type Notice = {key: number; kind: 'joined' | 'left'; name: string};

function usePresenceNotice(editing: ReviewUser[], own: string | null, ready: boolean): Notice | null {
  const [notice, setNotice] = useState<Notice | null>(null);
  const known = useRef<Map<string, ReviewUser> | null>(null);
  const readyAt = useRef(0);
  const key = editing.map(user => user.idOriginal).join('|');

  useEffect(() => {
    if (!ready) return;
    if (!readyAt.current) readyAt.current = Date.now();
    const current = new Map(editing.map(user => [user.idOriginal, user]));
    const before = known.current;
    known.current = current;
    if (!before || Date.now() - readyAt.current < SETTLE_MS) return;
    const joined = editing.find(user => !before.has(user.idOriginal) && user.id !== own);
    const left = [...before.values()].find(user => !current.has(user.idOriginal));
    if (joined) setNotice({key: Date.now(), kind: 'joined', name: joined.name});
    else if (left) setNotice({key: Date.now(), kind: 'left', name: left.name});
  }, [key, own, ready]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [notice]);

  return notice;
}

export function PresenceStrip({canFollow = true}: {canFollow?: boolean}) {
  const state = useReviewState();
  const avatarOf = useAvatarOf();
  const {users, own} = useReviewUsers();

  const present = useMemo(() => {
    const byPerson = new Map<string, ReviewUser>();
    for (const user of users) {
      const known = byPerson.get(user.idOriginal);
      if (!known || user.id === own || (known.id !== own && known.view && !user.view)) byPerson.set(user.idOriginal, user);
    }
    return [...byPerson.values()].sort((a, b) => Number(b.id === own) - Number(a.id === own) || Number(a.view) - Number(b.view));
  }, [users, own]);

  const notice = usePresenceNotice(present, own, state.ready);
  const together = present.length > 1;
  if (!together && !notice) return null;

  const overflow = present.length > MAX_VISIBLE + 1;
  const shown = overflow ? present.slice(0, MAX_VISIBLE) : present;

  return (
    <div className="flex items-center gap-10" data-docs-presence={present.length} data-docs-presence-viewers={present.filter(user => user.view).length}>
      <AnimatePresence>
        {notice && (
          <m.span
            key={notice.key}
            role="status"
            className="hidden whitespace-nowrap text-xs text-muted md:inline"
            initial={{opacity: 0, y: 6, filter: 'blur(2px)'}}
            animate={{opacity: 1, y: 0, filter: 'blur(0px)'}}
            exit={{opacity: 0, y: -4, filter: 'blur(2px)'}}
            transition={RISE}
          >
            {notice.kind === 'joined' ? <Trans message=":name joined" values={{name: notice.name}} /> : <Trans message=":name left" values={{name: notice.name}} />}
          </m.span>
        )}
      </AnimatePresence>
      {together && (
        <div className="flex items-center -space-x-6">
          <AnimatePresence initial={false}>
            {shown.map(user => (
              <m.span key={user.idOriginal} className="relative flex" initial={{opacity: 0, scale: 0.6}} animate={{opacity: 1, scale: 1}} exit={{opacity: 0, scale: 0.6}} transition={POP}>
                <PersonButton user={user} avatar={avatarOf(user.idOriginal)} self={user.id === own} following={state.following === user.id} canFollow={canFollow && !user.view} />
              </m.span>
            ))}
          </AnimatePresence>
          {overflow && <OverflowList users={present} own={own} avatarOf={avatarOf} following={state.following} canFollow={canFollow} />}
        </div>
      )}
    </div>
  );
}
