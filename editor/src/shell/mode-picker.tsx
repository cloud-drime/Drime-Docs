import {ReactNode, useRef, useState} from 'react';
import clsx from 'clsx';
import {CheckIcon, ChevronDownIcon} from '@drime-docs/icons';
import {DialogTrigger, toast, Tooltip} from '../ui';
import {message, type MessageDescriptor, Trans} from '../i18n';
import {useEngine} from '../engine/engine-context';
import {OfficePopoverSurface} from './toolbar/office-popover-surface';
import {TOOL_CONTROL, TOOL_TRIGGER, ToolGroup} from './toolbar/toolbar-kit';

const VIEW_TOAST_WITH_ACTION_MS = 6000;

export interface ModeOption<Id extends string> {
  id: Id;
  label: MessageDescriptor;
  description: MessageDescriptor;
  icon: ReactNode;
}

interface ModePickerProps<Id extends string> {
  current: ModeOption<Id>;
  options: ModeOption<Id>[];
  fixed?: boolean;
  disabled?: boolean;
  onSelect: (id: Id) => void;
}

export function ModePicker<Id extends string>({current, options, fixed, disabled, onSelect}: ModePickerProps<Id>) {
  const engine = useEngine();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLElement>(null);

  return (
    <ToolGroup className="flex-shrink-0">
      {fixed ? (
        <span data-docs-mode={current.id} className="flex h-34 items-center gap-6 pl-8 pr-6 text-sm text-main">
          {current.icon}
          <span className="max-md:sr-only">
            <Trans {...current.label} />
          </span>
        </span>
      ) : (
        <DialogTrigger type="popover" placement="bottom-end" offset={6} isOpen={open} onOpenChange={setOpen} onClose={() => engine.focus()} triggerRef={triggerRef} moveFocusToDialog={false}>
          <Tooltip ref={triggerRef} label={<Trans message="Editing mode" />} placement="bottom" isDisabled={open}>
            <button
              type="button"
              aria-expanded={open}
              disabled={disabled}
              data-docs-mode={current.id}
              className={clsx(TOOL_CONTROL, TOOL_TRIGGER, 'text-sm', open ? 'bg-hover' : 'hover:bg-hover')}
              onClick={() => setOpen(value => !value)}
            >
              <span className="flex items-center gap-6">
                {current.icon}
                <span className="max-md:sr-only">
                  <Trans {...current.label} />
                </span>
                {!disabled && <ChevronDownIcon size="xs" className={clsx('text-muted transition-transform', open && 'rotate-180')} />}
              </span>
            </button>
          </Tooltip>
          <OfficePopoverSurface width={264}>
            {options.map(mode => {
              const selected = mode.id === current.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={selected}
                  data-docs-mode-option={mode.id}
                  className="flex min-h-[52px] w-full items-center gap-12 rounded-[10px] px-10 py-6 text-left text-main hover:bg-hover"
                  onClick={() => {
                    setOpen(false);
                    onSelect(mode.id);
                  }}
                >
                  <span className="flex h-20 w-20 flex-shrink-0 items-center justify-center">{mode.icon}</span>
                  <span className="min-w-0 flex-auto">
                    <span className="block text-sm">
                      <Trans {...mode.label} />
                    </span>
                    <span className="block truncate text-xs text-muted">
                      <Trans {...mode.description} />
                    </span>
                  </span>
                  {selected && <CheckIcon size="sm" className="flex-shrink-0" />}
                </button>
              );
            })}
          </OfficePopoverSurface>
        </DialogTrigger>
      )}
    </ToolGroup>
  );
}

export function notifyViewMode(id: string, cancel?: () => void) {
  toast(message('View mode enabled'), {
    id,
    duration: cancel ? VIEW_TOAST_WITH_ACTION_MS : undefined,
    action: cancel ? {label: message('Cancel'), action: cancel} : undefined,
  });
}
