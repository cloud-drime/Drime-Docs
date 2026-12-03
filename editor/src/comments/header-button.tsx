import {ReactElement} from 'react';
import clsx from 'clsx';
import {CommentsIcon} from '@drime-docs/icons';
import {Tooltip} from '../ui';
import {Trans, useTrans} from '../i18n';
import {useCommand} from '../commands/command-context';
import {PresenceStrip} from './presence-strip';

export function HeaderButton({id, icon, dot}: {id: string; icon: ReactElement; dot?: boolean}) {
  const {trans} = useTrans();
  const {checked, enabled, label, run} = useCommand(id);
  return (
    <Tooltip label={<Trans {...label} />} placement="bottom" delay={150}>
      <button
        type="button"
        aria-label={trans(label)}
        aria-pressed={checked === true}
        disabled={!enabled}
        data-command={id}
        className={clsx(
          'docs-press office-chrome-button relative inline-flex h-34 w-34 flex-shrink-0 items-center justify-center rounded-xl border border-divider text-main outline-none',
          'focus-visible:ring-2 focus-visible:ring-primary/40 disabled:pointer-events-none disabled:opacity-40',
        )}
        onClick={() => run()}
      >
        {icon}
        {dot && (
          <span className="docs-badge" data-open="true" style={{top: 5, right: 5}} aria-hidden>
            <span className="docs-badge-dot block h-8 w-8 rounded-full bg-primary ring-2 ring-paper" />
          </span>
        )}
      </button>
    </Tooltip>
  );
}

export function CommentsButton() {
  return <HeaderButton id="review.comments-panel" icon={<CommentsIcon size="sm" />} />;
}

export function ReviewActions() {
  return (
    <>
      <PresenceStrip canFollow={false} />
      <CommentsButton />
    </>
  );
}
