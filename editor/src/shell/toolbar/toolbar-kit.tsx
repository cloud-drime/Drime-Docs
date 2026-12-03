import {ReactNode, useRef, useState} from 'react';
import clsx from 'clsx';
import {Placement} from '@floating-ui/react';
import {MessageDescriptor, Trans, useTrans} from '../../i18n';
import {DialogTrigger, Tooltip, TooltipShortcut} from '../../ui';
import {ChevronDownIcon} from '@drime-docs/icons';
import type {MenuNode} from '../../commands/command';
import {useCommand} from '../../commands/command-context';
import {useEngine} from '../../engine/engine-context';
import {MenuRows} from '../menus/menu-rows';
import {OfficePopoverSurface} from './office-popover-surface';

export function ToolGroup({children, className}: {children: ReactNode; className?: string}) {
  return (
    <div
      className={clsx('office-tool-group relative flex h-34 flex-shrink-0 items-center gap-2 px-[2px] [[data-density=compact]_&]:gap-0', className)}
    >
      {children}
    </div>
  );
}

export const TOOL_CONTROL =
  'docs-press flex h-34 flex-shrink-0 items-center justify-center gap-2 rounded-lg text-main outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/40 disabled:pointer-events-none disabled:opacity-40';
export const TOOL_ICON = 'w-32 [[data-density=compact]_&]:w-[28px]';
export const TOOL_TRIGGER = 'min-w-32 pl-8 pr-6 [[data-density=compact]_&]:gap-0 [[data-density=compact]_&]:pl-[6px] [[data-density=compact]_&]:pr-[4px]';
const TOOL_ICON_TRIGGER = 'min-w-32 px-[6px] [[data-density=compact]_&]:min-w-[28px] [[data-density=compact]_&]:px-[4px]';
export const TOOL_CARET = 'w-20 px-0';

export function ToolButton({id, value, icon, label: labelOverride, placement = 'bottom'}: {id: string; value?: unknown; icon?: ReactNode; label?: MessageDescriptor; placement?: Placement}) {
  const {command, enabled, checked, label: commandLabel, icon: commandIcon, run} = useCommand(id);
  const label = labelOverride ?? commandLabel;
  const {trans} = useTrans();
  const engine = useEngine();
  const pressed = checked === true;
  return (
    <Tooltip
      placement={placement}
      label={
        command.shortcut ? (
          <TooltipShortcut label={<Trans {...label} />} combo={command.shortcut} />
        ) : (
          <Trans {...label} />
        )
      }
    >
      <button
        type="button"
        aria-label={trans(label)}
        aria-pressed={checked === undefined ? undefined : checked === 'mixed' ? 'mixed' : pressed}
        disabled={!enabled}
        data-command={id}
        className={clsx(TOOL_CONTROL, TOOL_ICON, pressed ? 'bg-selected' : checked === 'mixed' ? 'border border-dashed border-divider' : 'hover:bg-hover')}
        onMouseDown={event => event.preventDefault()}
        onClick={() => {
          const away = document.activeElement !== engine.frame();
          run(value);
          if (away) engine.focus();
        }}
      >
        {icon ?? commandIcon}
      </button>
    </Tooltip>
  );
}

export function ToolDropdown({
  label,
  trigger,
  children,
  placement = 'bottom-start',
  width,
  disabled,
  triggerClassName,
  caret = true,
  name,
}: {
  label: ReactNode;
  trigger: ReactNode;
  children: (close: () => void) => ReactNode;
  placement?: Placement;
  width?: number;
  disabled?: boolean;
  triggerClassName?: string;
  caret?: boolean;
  name?: string;
}) {
  const [open, setOpen] = useState(false);
  const engine = useEngine();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    engine.focus();
  };
  const shape = trigger == null ? TOOL_CARET : caret ? TOOL_TRIGGER : TOOL_ICON_TRIGGER;
  return (
    <DialogTrigger
      type="popover"
      placement={placement}
      offset={6}
      isOpen={open}
      onOpenChange={setOpen}
      onClose={() => engine.focus()}
      triggerRef={triggerRef}
      moveFocusToDialog={false}
      returnFocusToTrigger={false}
    >
      <Tooltip ref={triggerRef} label={label} placement="bottom" isDisabled={open}>
        <button
          type="button"
          aria-expanded={open}
          disabled={disabled}
          data-tool-menu={name}
          className={clsx(TOOL_CONTROL, shape, open ? 'bg-hover' : 'hover:bg-hover', triggerClassName)}
          onClick={() => (open ? close() : setOpen(true))}
        >
          {trigger}
          {caret && <ChevronDownIcon size="xs" className={clsx('flex-shrink-0 text-muted transition-transform', open && 'rotate-180')} />}
        </button>
      </Tooltip>
      <OfficePopoverSurface width={width}>{children(close)}</OfficePopoverSurface>
    </DialogTrigger>
  );
}

export function ToolMenu(props: {
  label: ReactNode;
  trigger: ReactNode;
  nodes: MenuNode[];
  placement?: Placement;
  width?: number;
  triggerClassName?: string;
  disabled?: boolean;
  name?: string;
}) {
  const {nodes, ...rest} = props;
  return <ToolDropdown {...rest}>{close => <MenuRows nodes={nodes} close={close} />}</ToolDropdown>;
}
