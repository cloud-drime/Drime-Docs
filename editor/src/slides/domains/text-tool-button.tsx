import clsx from 'clsx';
import {Trans} from '../../i18n';
import {useCommand} from '../../commands/command-context';
import {TOOL_CONTROL} from '../../shell/toolbar/toolbar-kit';

export function TextToolButton({id, panel}: {id: string; panel?: string}) {
  const {enabled, label, run} = useCommand(id);
  return (
    <button
      type="button"
      data-command={id}
      data-panel={panel}
      disabled={!enabled}
      className={clsx(TOOL_CONTROL, 'px-8 text-sm hover:bg-hover')}
      onMouseDown={event => event.preventDefault()}
      onClick={() => run()}
    >
      <Trans {...label} />
    </button>
  );
}
