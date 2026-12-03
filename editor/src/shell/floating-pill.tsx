import {ReactNode} from 'react';
import clsx from 'clsx';
import {MessageDescriptor, Trans, useTrans} from '../i18n';
import {Tooltip} from '../ui';
import {useCommand} from '../commands/command-context';
import {useEngine} from '../engine/engine-context';

export const FLOATING_PILL = 'flex h-42 items-center gap-2 rounded-2xl border border-divider bg-paper px-5 shadow-xl';

export const PILL_BUTTON =
  'flex h-32 w-32 flex-shrink-0 items-center justify-center rounded-lg text-main outline-none disabled:opacity-40 enabled:hover:bg-hover focus-visible:bg-hover';

export function PillDivider() {
  return <div className="mx-4 h-20 w-px flex-shrink-0 bg-divider" />;
}

export function PillCommand({id, icon, label: labelOverride}: {id: string; icon: ReactNode; label?: MessageDescriptor}) {
  const {enabled, checked, label: commandLabel, run} = useCommand(id);
  const label = labelOverride ?? commandLabel;
  const engine = useEngine();
  const {trans} = useTrans();
  return (
    <Tooltip label={<Trans {...label} />} placement="top" delay={150} offset={6}>
      <button
        type="button"
        aria-label={trans(label)}
        aria-pressed={checked === undefined ? undefined : checked === true}
        disabled={!enabled}
        data-command={id}
        className={clsx(PILL_BUTTON, checked === true && 'bg-selected')}
        onMouseDown={event => event.preventDefault()}
        onClick={() => {
          run();
          engine.focus();
        }}
      >
        {icon}
      </button>
    </Tooltip>
  );
}
