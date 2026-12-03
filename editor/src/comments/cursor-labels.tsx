import {useState} from 'react';
import {AnimatePresence, m} from 'framer-motion';
import clsx from 'clsx';
import {avatarInitial, useAvatarPaint} from '../ui';
import {message, useTrans} from '../i18n';
import {useAvatarOf, useCursorLabels, useReviewUsers} from './store';

export function CursorLabels({hostEl}: {hostEl: HTMLElement}) {
  const {trans} = useTrans();
  const labels = useCursorLabels();
  const {users} = useReviewUsers();
  const avatarOf = useAvatarOf();
  const width = hostEl.clientWidth;
  const height = hostEl.clientHeight;

  return (
    <AnimatePresence>
      {labels
        .filter(label => label.x >= 0 && label.x < width && label.y >= 0 && label.y < height)
        .map(label => {
          const user = users.find(candidate => candidate.id === label.id);
          const name = user?.name || trans(message('Guest'));
          const picture = avatarOf(user?.idOriginal);
          const below = label.y < 22;
          return (
            <m.div
              key={label.id}
              data-docs-cursor-label={label.id}
              aria-hidden
              className="pointer-events-none absolute z-[15]"
              style={{left: label.x, top: label.y}}
              initial={{opacity: 0}}
              animate={{opacity: 1}}
              exit={{opacity: 0}}
              transition={{duration: 0.15, ease: 'easeOut'}}
            >
              <div
                className={clsx(
                  'absolute left-0 flex max-w-[180px] items-center gap-[5px] whitespace-nowrap py-2 pl-2 pr-[7px] text-[11px] font-semibold leading-[16px] text-white shadow-sm',
                  below ? 'top-[20px] rounded-[6px] rounded-tl-none' : 'bottom-0 rounded-[6px] rounded-bl-none',
                )}
                style={{backgroundColor: label.color}}
              >
                <ChipFace name={name} picture={picture} />
                <span className="min-w-0 truncate">{name}</span>
              </div>
            </m.div>
          );
        })}
    </AnimatePresence>
  );
}

function ChipFace({name, picture}: {name: string; picture?: string}) {
  const [failed, setFailed] = useState<string | null>(null);
  const paint = useAvatarPaint({name});
  const url = picture && picture !== failed ? picture : '';
  return (
    <span
      data-docs-cursor-face={url ? 'photo' : 'initials'}
      className="flex h-16 w-16 flex-shrink-0 items-center justify-center overflow-hidden rounded-[4px] text-[9px] font-bold shadow-[inset_0_0_0_1px_rgba(255,255,255,0.35)]"
      style={url ? undefined : paint}
    >
      {url ? <img src={url} alt="" onError={() => setFailed(url)} className="h-full w-full object-cover" /> : avatarInitial(name)}
    </span>
  );
}
