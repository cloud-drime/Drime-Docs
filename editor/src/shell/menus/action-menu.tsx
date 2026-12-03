import {ReactElement, ReactNode, useMemo, useRef, useState} from 'react';
import {CheckIcon} from '@drime-docs/icons';
import {MessageDescriptor, Trans} from '../../i18n';
import {DialogTrigger} from '../../ui';
import {MenuNode, sep} from '../../commands/command';
import {OfficePopoverSurface} from '../toolbar/office-popover-surface';
import {MENU_ROW, MenuRows} from './menu-rows';

export interface ActionItem {
  key: string;
  label: MessageDescriptor;
  checked?: boolean;
  dividerBefore?: boolean;
  submenu?: ActionItem[];
}

function ActionRow({item, onClick}: {item: ActionItem; onClick: () => void}) {
  return (
    <button type="button" role={item.checked === undefined ? 'menuitem' : 'menuitemcheckbox'} aria-checked={item.checked} className={MENU_ROW} onClick={onClick}>
      <span className="min-w-0 flex-auto truncate">
        <Trans {...item.label} />
      </span>
      {item.checked && <CheckIcon size="sm" className="flex-shrink-0" />}
    </button>
  );
}

function actionNodes(items: ActionItem[], onSelect: (key: string) => void): MenuNode[] {
  return items.flatMap((item, index) => {
    const nodes: MenuNode[] = index > 0 && item.dividerBefore ? [sep] : [];
    if (item.submenu) {
      nodes.push({type: 'submenu', id: item.key, label: item.label, items: actionNodes(item.submenu, onSelect)});
    } else {
      nodes.push({
        type: 'custom',
        id: item.key,
        render: close => (
          <ActionRow
            item={item}
            onClick={() => {
              close();
              onSelect(item.key);
            }}
          />
        ),
      });
    }
    return nodes;
  });
}

const WIDTH = 240;

export function ActionMenuButton({items, onSelect, children}: {items: ActionItem[]; onSelect: (key: string) => void; children: ReactElement}) {
  const [open, setOpen] = useState(false);
  return (
    <DialogTrigger type="popover" placement="bottom-end" offset={6} isOpen={open} onOpenChange={setOpen} returnFocusToTrigger={false}>
      {children}
      <OfficePopoverSurface minWidth={WIDTH}>
        <MenuRows nodes={actionNodes(items, onSelect)} close={() => setOpen(false)} plain />
      </OfficePopoverSurface>
    </DialogTrigger>
  );
}

export function ActionContextMenu({
  position,
  items,
  onSelect,
  onClose,
}: {
  position: {x: number; y: number} | null;
  items: ActionItem[];
  onSelect: (key: string) => void;
  onClose: () => void;
}): ReactNode {
  const anchor = useMemo(
    () => (position ? {getBoundingClientRect: () => new DOMRect(position.x, position.y, 0, 0)} : null),
    [position],
  );
  const anchorRef = useRef(anchor);
  anchorRef.current = anchor;
  return (
    <DialogTrigger
      key={position ? `${position.x},${position.y}` : 'closed'}
      type="popover"
      placement="bottom-start"
      offset={2}
      isOpen={!!position}
      onOpenChange={open => !open && onClose()}
      triggerRef={anchorRef}
      returnFocusToTrigger={false}
    >
      <OfficePopoverSurface minWidth={WIDTH}>
        <MenuRows nodes={actionNodes(items, onSelect)} close={onClose} autoFocus plain />
      </OfficePopoverSurface>
    </DialogTrigger>
  );
}
