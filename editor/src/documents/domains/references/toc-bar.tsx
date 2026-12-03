import {forwardRef, ReactNode, useLayoutEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import clsx from 'clsx';
import {DeleteIcon, PencilLineIcon, PlusIcon, RefreshLineIcon, TableOfContentsLineIcon, UnlinkIcon} from '@drime-docs/icons';
import {message, MessageDescriptor, Trans, useTrans} from '../../../i18n';
import {DialogTrigger, MENU_ROW_RADIUS, Tooltip} from '../../../ui';
import {cmd, MenuNode} from '../../../commands/command';
import {useCommand, useEditorMode} from '../../../commands/command-context';
import {useEngine, useEngineValue} from '../../../engine/engine-context';
import {MenuRows} from '../../../shell/menus/menu-rows';
import {OfficePopoverSurface} from '../../../shell/toolbar/office-popover-surface';
import {TOC_CARET_EVENT, TocCaret, TocEntry} from './asc';

const OUTLINE_PADDING = 4;
const BAR_GAP = 10;
const CHIP_GAP = 8;
const MARGIN = 8;
const UPDATE_MENU_WIDTH = 200;

const BUTTON = clsx('flex h-32 w-32 flex-shrink-0 items-center justify-center text-main outline-none disabled:opacity-40 enabled:hover:bg-hover focus-visible:bg-hover', MENU_ROW_RADIUS);
const TEXT_BUTTON = clsx('flex h-32 flex-shrink-0 items-center gap-6 whitespace-nowrap px-8 text-sm text-main outline-none disabled:opacity-40 enabled:hover:bg-hover focus-visible:bg-hover', MENU_ROW_RADIUS);
const PILL = 'fixed z-[15] flex h-42 items-center gap-2 rounded-2xl border border-divider bg-paper px-5 shadow-xl';

const UPDATE_LABEL = message('Update table of contents');

const UPDATE_MENU: MenuNode[] = [
  cmd('references.toc-update', {value: true, label: message('Entire table')}),
  cmd('references.toc-update-pages', {value: true, label: message('Page numbers only')}),
];

const sameCaret = (a: TocCaret | null, b: TocCaret | null) => JSON.stringify(a) === JSON.stringify(b);

interface Place {
  x: number;
  y: number;
}

function usePlace(compute: (box: DOMRect, element: HTMLDivElement) => Place | null, key: string) {
  const engine = useEngine();
  const ref = useRef<HTMLDivElement>(null);
  const latest = useRef(compute);
  latest.current = compute;
  const [place, setPlace] = useState<Place | null>(null);

  useLayoutEffect(() => {
    const frame = engine.frame()?.getBoundingClientRect();
    const element = ref.current;
    const next = frame && element ? latest.current(frame, element) : null;
    setPlace(previous => (next && previous && Math.abs(previous.x - next.x) < 1 && Math.abs(previous.y - next.y) < 1 ? previous : next));
  }, [engine, key]);

  return {ref, place};
}

const placed = (place: Place | null) => ({left: place?.x ?? 0, top: place?.y ?? 0, visibility: place ? undefined : ('hidden' as const)});

interface BarButtonProps {
  id: string;
  icon: ReactNode;
  label?: MessageDescriptor;
  onClick?: () => void;
}

const BarButton = forwardRef<HTMLButtonElement, BarButtonProps>(function BarButton({id, icon, label: override, onClick, ...rest}, ref) {
  const {trans} = useTrans();
  const {enabled, label: commandLabel, run} = useCommand(id);
  const label = override ?? commandLabel;
  return (
    <Tooltip label={<Trans {...label} />} placement="top" delay={150} offset={6}>
      <button {...rest} ref={ref} type="button" aria-label={trans(label)} disabled={!enabled} data-command={id} className={BUTTON} onClick={onClick ?? (() => run(true))}>
        {icon}
      </button>
    </Tooltip>
  );
});

function AllLevelsButton() {
  const {enabled, label, run} = useCommand('references.toc-all-levels');
  return (
    <button type="button" disabled={!enabled} data-command="references.toc-all-levels" className={TEXT_BUTTON} onClick={() => run(true)}>
      <TableOfContentsLineIcon size="sm" />
      <Trans {...label} />
    </button>
  );
}

function UpdateMenu({open, onOpenChange}: {open: boolean; onOpenChange: (open: boolean) => void}) {
  return (
    <DialogTrigger type="popover" placement="bottom" offset={8} isOpen={open} onOpenChange={onOpenChange} returnFocusToTrigger={false}>
      <BarButton id="references.toc-update" label={UPDATE_LABEL} icon={<RefreshLineIcon size="sm" />} />
      <OfficePopoverSurface minWidth={UPDATE_MENU_WIDTH}>
        <MenuRows nodes={UPDATE_MENU} close={() => onOpenChange(false)} />
      </OfficePopoverSurface>
    </DialogTrigger>
  );
}

function TocOutline({rect}: {rect: NonNullable<TocCaret['rect']>}) {
  const engine = useEngine();
  const frame = engine.frame()?.getBoundingClientRect();
  if (!frame) return null;
  return createPortal(
    <div className="pointer-events-none fixed z-[14] overflow-hidden" style={{left: frame.left, top: frame.top, width: frame.width, height: frame.height}} data-docs-toc-outline>
      <div
        className="absolute text-main"
        style={{
          left: rect.left - OUTLINE_PADDING,
          top: rect.top - OUTLINE_PADDING,
          width: rect.right - rect.left + OUTLINE_PADDING * 2,
          height: rect.bottom - rect.top + OUTLINE_PADDING * 2,
          border: '1px solid currentColor',
          borderRadius: 6,
          opacity: 0.3,
        }}
      />
    </div>,
    document.body,
  );
}

interface TocMiniBarProps {
  rect: NonNullable<TocCaret['rect']>;
  empty: boolean;
  missing: boolean;
  outside: boolean;
  updateOpen: boolean;
  onUpdateOpen: (open: boolean) => void;
}

function TocMiniBar({rect, empty, missing, outside, updateOpen, onUpdateOpen}: TocMiniBarProps) {
  const {trans} = useTrans();
  const {ref, place} = usePlace(
    (frame, bar) => {
      const top = rect.top + frame.top - OUTLINE_PADDING;
      const bottom = rect.bottom + frame.top + OUTLINE_PADDING;
      const minY = frame.top + MARGIN;
      if (bottom < minY + bar.offsetHeight || top > frame.bottom - MARGIN) return null;
      const center = (rect.left + rect.right) / 2 + frame.left;
      const x = Math.max(frame.left + MARGIN, Math.min(center - bar.offsetWidth / 2, frame.right - bar.offsetWidth - MARGIN));
      return {x, y: Math.max(minY, top - bar.offsetHeight - BAR_GAP)};
    },
    JSON.stringify(rect),
  );

  return createPortal(
    <div ref={ref} role="toolbar" aria-label={trans(message('Table of contents'))} data-docs-toc-bar={empty ? 'empty' : 'filled'} className={PILL} style={placed(place)} onMouseDown={event => event.preventDefault()}>
      {outside && <AllLevelsButton />}
      {empty ? (
        <BarButton id="references.toc-update" label={UPDATE_LABEL} icon={<RefreshLineIcon size="sm" />} />
      ) : missing ? (
        <BarButton id="references.toc-add-heading" icon={<PlusIcon size="sm" />} />
      ) : (
        <UpdateMenu open={updateOpen} onOpenChange={onUpdateOpen} />
      )}
      <BarButton id="references.toc-remove" icon={<DeleteIcon size="sm" />} />
    </div>,
    document.body,
  );
}

function TocEntryChip({entry}: {entry: TocEntry}) {
  const {ref, place} = usePlace(
    (frame, chip) => {
      const left = entry.left + frame.left;
      const below = entry.bottom + frame.top + CHIP_GAP;
      if (entry.bottom + frame.top < frame.top + MARGIN || entry.top + frame.top > frame.bottom - MARGIN) return null;
      const x = Math.max(frame.left + MARGIN, Math.min(left, frame.right - chip.offsetWidth - MARGIN));
      const fits = below + chip.offsetHeight <= frame.bottom - MARGIN;
      return {x, y: fits ? below : entry.top + frame.top - chip.offsetHeight - CHIP_GAP};
    },
    JSON.stringify(entry),
  );

  return createPortal(
    <div ref={ref} data-docs-toc-chip className={PILL} style={placed(place)} onMouseDown={event => event.preventDefault()}>
      <span className="flex min-w-0 max-w-[260px] items-center gap-6 px-6 text-sm text-main">
        <TableOfContentsLineIcon size="sm" className="flex-shrink-0" />
        <span className="truncate">{entry.exists ? entry.text : <Trans message="Heading doesn't exist" />}</span>
      </span>
      {entry.linked && <BarButton id="references.hyperlink-edit" icon={<PencilLineIcon size="sm" />} />}
      {entry.linked && <BarButton id="references.hyperlink-remove" icon={<UnlinkIcon size="sm" />} />}
    </div>,
    document.body,
  );
}

export function TocBar({hidden}: {hidden: boolean}) {
  const caret = useEngineValue(TOC_CARET_EVENT, args => (args[0] as TocCaret | null) ?? null, null, sameCaret);
  const menuOpen = useEngineValue('docs:menu-open', args => !!args[0], false);
  const editing = useEditorMode() === 'edit';
  const [updateOpen, setUpdateOpen] = useState(false);
  const rect = caret?.rect ?? null;
  if (!rect || !editing || hidden || menuOpen) return null;

  return (
    <>
      <TocOutline rect={rect} />
      <TocMiniBar rect={rect} empty={!!caret?.empty} missing={!!caret?.entry && !caret.entry.exists} outside={!!caret?.outside} updateOpen={updateOpen} onUpdateOpen={setUpdateOpen} />
      {caret?.entry && <TocEntryChip entry={caret.entry} />}
    </>
  );
}
