import {ReactNode, RefObject, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import clsx from 'clsx';
import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  BoldIcon,
  CommentAddIcon,
  CropLineIcon,
  DeleteIcon,
  EraserIcon,
  FlipIcon,
  ItalicIcon,
  LinkIcon,
  PencilLineIcon,
  PlayIcon,
  RotateLineIcon,
  StrikethroughIcon,
  TableIcon,
  UnderlineIcon,
} from '@drime-docs/icons';
import {message, MessageDescriptor, Trans, useTrans} from '../../../i18n';
import {ConfirmationDialog, openExternal, Tooltip, useModifierNames} from '../../../ui';
import {FLOATING_PILL, PILL_BUTTON, PillCommand, PillDivider} from '../../../shell/floating-pill';
import {IMAGE_ALIGN, IMAGE_WRAP, imageAlignCommand} from './image-align';
import {useObjectSelection} from './object-commands';
import {usePhone} from '../../../shell/responsive';
import {keepsMoving, liveScroll, PillAnchor, PillMode, placeBelow, placePill, readAnchor, readMotion, Rect, ScrollMotion} from './pill-place';
import {LazyLinkCard} from '../../../media/links/lazy';
import {useCommand, useEditorMode} from '../../../commands/command-context';
import {useEngine, useEngineValue} from '../../../engine/engine-context';
import {openEngineDialog} from '../../../shell/engine-dialog';
import type {RowAction} from './context-menu-model';
import {playLinkedPicture} from '../../../media/video';
import {isActionable, isKnownCommand, useRunAction} from './run-action';
import {ExtensionSelectionActions} from '../../../shell/editor-extensions';

interface SelectionRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  collapsed: boolean;
}

interface SelectionSummary {
  kind: 'none' | 'text' | 'image' | 'shape' | 'chart';
  locked: boolean;
  inTable: boolean;
  canComment: boolean;
  canCopy: boolean;
  link: {value: string; tooltip: string; text: string; object?: boolean} | null;
  rect: SelectionRect | null;
  anchor?: unknown;
  dragging: boolean;
  typing: boolean;
}

const PILL_GAP = 10;
const PILL_MARGIN = 8;

interface HoverTip {
  kind: 'hyperlink' | 'footnote' | 'form' | 'placeholder-image' | 'placeholder-url' | 'locked';
  text: string;
  value?: string;
  x: number;
  y: number;
}

function PillAction({label, icon, action, disabled}: {label: MessageDescriptor; icon: ReactNode; action: RowAction; disabled?: boolean}) {
  const run = useRunAction();
  const {trans} = useTrans();
  if (!isActionable(action)) return null;
  return (
    <Tooltip label={<Trans {...label} />} placement="top" delay={150} offset={6}>
      <button type="button" aria-label={trans(label)} disabled={disabled} className={PILL_BUTTON} onMouseDown={event => event.preventDefault()} onClick={() => run(action)}>
        {icon}
      </button>
    </Tooltip>
  );
}

function PillLink({locked}: {locked: boolean}) {
  const {enabled, run} = useCommand('references.hyperlink');
  const {trans} = useTrans();
  const usable = enabled && !locked;
  return (
    <Tooltip label={usable ? <Trans message="Link" /> : <Trans message="A link cannot be added to this selection" />} placement="top" delay={150} offset={6}>
      <span className="inline-flex flex-shrink-0">
        <button
          type="button"
          aria-label={trans(message('Link'))}
          disabled={!usable}
          data-command="references.hyperlink"
          className={clsx(PILL_BUTTON, !usable && 'pointer-events-none')}
          onMouseDown={event => event.preventDefault()}
          onClick={() => run()}
        >
          <LinkIcon size="sm" />
        </button>
      </span>
    </Tooltip>
  );
}

const COMMENT_ICON = <CommentAddIcon size="sm" />;
const EDIT_ICON = <PencilLineIcon size="sm" />;
const DELETE_ICON = <DeleteIcon size="sm" />;

function TextPill({selection}: {selection: SelectionSummary}) {
  return (
    <>
      <ExtensionSelectionActions />
      <PillCommand id="bold" icon={<BoldIcon size="sm" />} />
      <PillCommand id="italic" icon={<ItalicIcon size="sm" />} />
      <PillCommand id="underline" icon={<UnderlineIcon size="sm" />} />
      <PillCommand id="strikethrough" icon={<StrikethroughIcon size="sm" />} />
      <PillCommand id="clear-formatting" icon={<EraserIcon size="sm" />} />
      <PillDivider />
      <PillLink locked={selection.locked} />
      <PillAction label={message('Add comment')} icon={COMMENT_ICON} action={{command: 'review.add-comment'}} disabled={!selection.canComment} />
    </>
  );
}

function PillPlay({url}: {url: string}) {
  const engine = useEngine();
  const {trans} = useTrans();
  return (
    <Tooltip label={<Trans message="Play video" />} placement="top" delay={150} offset={6}>
      <button type="button" aria-label={trans(message('Play video'))} data-video-play className={PILL_BUTTON} onMouseDown={event => event.preventDefault()} onClick={() => playLinkedPicture(engine, url)}>
        <PlayIcon size="sm" />
      </button>
    </Tooltip>
  );
}

const PHONE_WRAPS = new Set(['media.wrap-inline', 'media.wrap-square']);

function ImageLayout() {
  const object = useObjectSelection();
  const phone = usePhone();
  if (!object || object.kind === 'table') return null;
  return (
    <>
      {IMAGE_ALIGN.map(({side, label, icon}) => {
        const id = imageAlignCommand(object.wrap, side);
        return isKnownCommand(id) ? <PillCommand key={id} id={id} icon={icon} label={label} /> : null;
      })}
      {object.canWrap && (
        <>
          <PillDivider />
          {IMAGE_WRAP.filter(({id}) => isKnownCommand(id) && (!phone || PHONE_WRAPS.has(id))).map(({id, icon}) => (
            <PillCommand key={id} id={id} icon={icon} />
          ))}
        </>
      )}
      <PillDivider />
    </>
  );
}

function ImagePill({selection}: {selection: SelectionSummary}) {
  const locked = selection.locked;
  const videos = useEngine().host.videos;
  const phone = usePhone();
  const video = selection.kind === 'image' && selection.link && videos?.detect(selection.link.value) ? selection.link.value : null;
  return (
    <>
      {video && (
        <>
          <PillPlay url={video} />
          <PillDivider />
        </>
      )}
      <ImageLayout />
      {!phone && (
        <>
          <PillAction label={message('Rotate 90° clockwise')} icon={<RotateLineIcon size="sm" />} action={{command: 'media.rotate-right', action: 'imgRotate', payload: 1}} disabled={locked} />
          <PillAction label={message('Flip horizontally')} icon={<FlipIcon size="sm" />} action={{command: 'media.flip-horizontal', action: 'imgFlip', payload: 1}} disabled={locked} />
        </>
      )}
      {selection.kind === 'image' && <PillAction label={message('Crop')} icon={<CropLineIcon size="sm" />} action={{command: 'media.crop', action: 'imgCrop', payload: true}} disabled={locked} />}
      <PillAction label={message('Image advanced settings')} icon={EDIT_ICON} action={{command: selection.kind === 'chart' ? 'media.edit-chart-data' : 'media.advanced'}} disabled={locked} />
      <PillDivider />
      <PillAction label={message('Add comment')} icon={COMMENT_ICON} action={{command: 'review.add-comment'}} disabled={!selection.canComment} />
    </>
  );
}

function TablePill({selection}: {selection: SelectionSummary}) {
  const locked = selection.locked;
  const row = (label: MessageDescriptor, icon: ReactNode, action: RowAction) => <PillAction label={label} action={action} disabled={locked} icon={icon} />;
  return (
    <>
      {row(message('Row above'), <ArrowUpIcon size="sm" />, {action: 'tableInsert', payload: 2})}
      {row(message('Row below'), <ArrowDownIcon size="sm" />, {action: 'tableInsert', payload: 3})}
      {row(message('Column left'), <ArrowLeftIcon size="sm" />, {action: 'tableInsert', payload: 0})}
      {row(message('Column right'), <ArrowRightIcon size="sm" />, {action: 'tableInsert', payload: 1})}
      <PillDivider />
      <PillAction label={message('Merge cells')} action={{command: 'tables.merge', action: 'tableMerge'}} disabled={locked} icon={<TableIcon size="sm" />} />
      <PillAction label={message('Cells')} action={{action: 'tableDelete', payload: 0}} disabled={locked} icon={DELETE_ICON} />
    </>
  );
}

const WEB_OR_MAIL = /^(https?:|mailto:)/i;

const linkDialog = () => import('../../../media/links/link-dialog').then(module => module.LinkDialog);

function LinkPill({link, onOpen}: {link: NonNullable<SelectionSummary['link']>; onOpen: (url: string) => void}) {
  const engine = useEngine();
  const edit = useCommand('references.hyperlink-edit');
  const editing = useEditorMode() === 'edit';
  const run = useRunAction();
  const url = link.value || '';
  const label = WEB_OR_MAIL.test(url) ? undefined : <span data-link-internal>{link.tooltip || link.text || url.replace(/^#/, '')}</span>;
  const editObject = async () => {
    const dialog = await linkDialog();
    const result = await openEngineDialog<{link: {adding: boolean; text: string; value: string; tooltip: string; count: number}}, {value: string}>(engine, dialog, {
      link: {adding: false, text: '', value: url, tooltip: '', count: 0},
    });
    engine.focus();
    if (result?.value) await engine.client.host('docsDrawingLinkSet', result.value);
  };
  return (
    <LazyLinkCard
      url={url}
      label={label}
      editable={link.object ? editing : edit.enabled}
      onOpen={() => onOpen(url)}
      onEdit={link.object ? () => void editObject() : () => edit.run()}
      onRemove={link.object ? undefined : () => run({command: 'references.hyperlink-remove', action: 'removeHyperlink'})}
    />
  );
}

function ObjectLinkCard({selection, onOpen}: {selection: SelectionSummary; onOpen: (url: string) => void}) {
  const ref = useRef<HTMLDivElement>(null);
  usePillPlacement(ref, 'object-link', selection.anchor ?? null, true);
  return (
    <div ref={ref} className="fixed left-0 top-0 z-[15]" style={{visibility: 'hidden'}} data-docs-link-card="object" onMouseDown={event => event.preventDefault()}>
      <LinkPill link={selection.link!} onOpen={onOpen} />
    </div>
  );
}

function pillContent(selection: SelectionSummary, inTocEntry: boolean): 'text' | 'image' | 'table' | 'link' | null {
  if (selection.dragging || selection.typing || !selection.rect) return null;
  if (selection.link && !selection.link.object && (selection.rect.collapsed || selection.rect.right - selection.rect.left < 1)) return inTocEntry ? null : 'link';
  if (selection.kind === 'image' || selection.kind === 'shape' || selection.kind === 'chart') return 'image';
  if (selection.kind === 'text' && !selection.rect.collapsed) return 'text';
  if (selection.inTable && selection.rect.collapsed) return 'table';
  return null;
}

function shift(rect: Rect, dx: number, dy: number): Rect {
  return {left: rect.left + dx, top: rect.top + dy, right: rect.right + dx, bottom: rect.bottom + dy};
}

function newer(a: PillAnchor | null, b: PillAnchor | null) {
  return !a || (b && b.time >= a.time) ? b : a;
}

function pillSpot(anchor: PillAnchor, host: DOMRect, pill: HTMLElement, scroll: number | null, previous: PillMode | null, below: boolean, cover: boolean) {
  const dx = host.left;
  const dy = host.top + (scroll !== null && anchor.scroll !== null ? anchor.scroll - scroll : 0);
  const view = shift(anchor.view, host.left, host.top);
  const area = {left: Math.max(view.left, host.left), top: Math.max(view.top, host.top), right: Math.min(view.right, host.right), bottom: Math.min(view.bottom, host.bottom)};
  const input = {area, box: shift(anchor.box, dx, dy), reach: shift(anchor.reach, dx, dy), width: pill.offsetWidth, height: pill.offsetHeight, gap: PILL_GAP, margin: PILL_MARGIN};
  return below ? placeBelow(input) : placePill(input, previous, cover);
}

function usePillPlacement(ref: RefObject<HTMLDivElement>, content: string | null, initial: unknown, below = false) {
  const engine = useEngine();
  const mode = useRef<{content: string | null; mode: PillMode | null}>({content: null, mode: null});
  useLayoutEffect(() => {
    const pill = ref.current;
    if (!pill || !content) return;
    if (mode.current.content !== content) mode.current = {content, mode: null};
    let anchor = newer(readAnchor(initial), readAnchor(engine.store.get('docs:selection-anchor')?.[0]));
    const firstMotion = engine.store.get('docs:scroll-motion')?.[0];
    let motion = readMotion(firstMotion);
    let garbled = firstMotion != null && !motion;
    let prior: ScrollMotion | null = null;
    let frame = 0;
    let seen: number[] = [];
    const place = (time: number) => {
      frame = 0;
      const now = performance.timeOrigin + time;
      const host = engine.frame()?.getBoundingClientRect();
      const scroll = anchor ? liveScroll(motion, prior, anchor.time, now, seen) : null;
      seen = [...seen.slice(-3), now];
      const spot = host && anchor && !garbled ? pillSpot(anchor, host, pill, scroll, mode.current.mode, below, content === 'image') : null;
      mode.current.mode = spot ? spot.mode : null;
      if (spot) {
        pill.style.transform = `translate3d(${Math.round(spot.x)}px, ${Math.round(spot.y)}px, 0)`;
        pill.style.visibility = '';
      } else {
        pill.style.visibility = 'hidden';
      }
      if (keepsMoving(motion, prior)) schedule();
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(place);
    };
    const unsubscribe = engine.store.subscribe('docs:selection-anchor', () => {
      const next = readAnchor(engine.store.get('docs:selection-anchor')?.[0]);
      anchor = next ? newer(anchor, next) : null;
      schedule();
    });
    const unsubscribeMotion = engine.store.subscribe('docs:scroll-motion', () => {
      const raw = engine.store.get('docs:scroll-motion')?.[0];
      const next = readMotion(raw);
      garbled = raw != null && !next;
      if (motion && next && next.time !== motion.time) prior = motion;
      motion = next;
      schedule();
    });
    const observer = new ResizeObserver(schedule);
    const iframe = engine.frame();
    if (iframe) observer.observe(iframe);
    observer.observe(pill);
    window.addEventListener('resize', schedule);
    place(performance.now());
    return () => {
      cancelAnimationFrame(frame);
      unsubscribe();
      unsubscribeMotion();
      observer.disconnect();
      window.removeEventListener('resize', schedule);
    };
  }, [engine, ref, content, initial, below]);
}

function SelectionPill({selection, onOpenLink}: {selection: SelectionSummary; onOpenLink: (url: string) => void}) {
  const ref = useRef<HTMLDivElement>(null);
  const inTocEntry = useEngineValue('docs:refs:toc', args => !!(args[0] as {entry?: unknown} | null)?.entry, false);
  const content = pillContent(selection, inTocEntry);
  const videos = useEngine().host.videos;
  usePillPlacement(ref, content, selection.anchor ?? null);

  if (!content) return null;
  const linkedObject = content === 'image' && !!selection.link?.value && !videos?.detect(selection.link.value);

  return createPortal(
    <>
      {linkedObject && <ObjectLinkCard selection={selection} onOpen={onOpenLink} />}
      <div
        ref={ref}
        className={clsx('fixed left-0 top-0 z-[15]', content !== 'link' && FLOATING_PILL)}
        style={{visibility: 'hidden'}}
        data-docs-floating-toolbar={content}
        onMouseDown={event => event.preventDefault()}
      >
        {content === 'text' && <TextPill selection={selection} />}
        {content === 'image' && <ImagePill selection={selection} />}
        {content === 'table' && <TablePill selection={selection} />}
        {content === 'link' && selection.link && <LinkPill link={selection.link} onOpen={onOpenLink} />}
      </div>
    </>,
    document.body,
  );
}

const TIP_LABELS = {
  'placeholder-image': message('Insert image from file'),
  'placeholder-url': message('Insert image from URL'),
};

const TOC_ANCHOR = /^#_Toc/;

function EngineHoverTip({tip}: {tip: HoverTip}) {
  const engine = useEngine();
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{left: number; top: number} | null>(null);
  const key = useModifierNames().mod;

  useLayoutEffect(() => {
    const frame = engine.frame()?.getBoundingClientRect();
    const element = ref.current;
    if (!frame || !element) return;
    let left = frame.left + tip.x + 5;
    let top = frame.top + tip.y - 15 - element.offsetHeight;
    if (left + element.offsetWidth > window.innerWidth) left = window.innerWidth - element.offsetWidth - 8;
    if (top < 8) top = frame.top + tip.y + 20;
    setPosition({left, top});
  }, [engine, tip]);

  const placeholder = tip.kind === 'placeholder-image' || tip.kind === 'placeholder-url';
  const tocEntry = tip.kind === 'hyperlink' && TOC_ANCHOR.test(tip.text);
  return createPortal(
    <div
      ref={ref}
      role="tooltip"
      data-docs-screen-tip={tip.kind}
      className="docs-tooltip pointer-events-none fixed max-w-[320px] rounded-[10px] px-10 py-5 text-xs font-medium leading-[18px] shadow-lg"
      style={{left: position?.left ?? 0, top: position?.top ?? 0, visibility: position ? undefined : 'hidden', zIndex: 55000}}
    >
      {placeholder ? <Trans {...TIP_LABELS[tip.kind as keyof typeof TIP_LABELS]} /> : !tocEntry && <div className="whitespace-pre-wrap break-words">{tip.text}</div>}
      {tip.kind === 'hyperlink' && (
        <div className={clsx(!tocEntry && 'opacity-70')}>
          {tocEntry ? <Trans message=":key + click to jump to the heading" values={{key}} /> : <Trans message=":key + click to open the link" values={{key}} />}
        </div>
      )}
    </div>,
    document.body,
  );
}

export function FloatingToolbarHost({pills = true}: {pills?: boolean}) {
  const engine = useEngine();
  const selection = useEngineValue<SelectionSummary | null>('docs:selection', args => args[0] as SelectionSummary, null);
  const tip = useEngineValue<HoverTip | null>('docs:screen-tip', args => (args[0] as HoverTip) ?? null, null);
  const menuOpen = useEngineValue('docs:menu-open', args => !!args[0], false);
  const videoHover = useEngineValue<string | null>('media:hover', args => (args[0] as {url?: string} | null)?.url ?? null, null);
  const videoPlaying = useEngineValue<string | null>('media:playing', args => (args[0] as string | null) ?? null, null);
  const composerOpen = useEngineValue('docs:composer-open', args => !!args[0], false);
  const covered = useEngineValue('docs:sheet-open', args => !!args[0], false);

  const openLink = (url: string, safe = true) => {
    if (selection?.kind === 'image' && playLinkedPicture(engine, url)) return;
    if (safe) {
      openExternal(url);
      return;
    }
    void openEngineDialog(engine, ConfirmationDialog, {
      title: <Trans message="Open this link?" />,
      body: <Trans message="This location may be unsafe: :url. Only open links from sources you trust. Do you want to continue?" values={{url}} />,
      confirm: <Trans message="Open" />,
    }).then(confirmed => {
      if (confirmed) openExternal(url);
    });
  };
  const openLinkRef = useRef(openLink);
  openLinkRef.current = openLink;

  useEffect(
    () =>
      engine.store.subscribe('docs:hyperlink-click', () => {
        const click = engine.store.get('docs:hyperlink-click')?.[0] as {url: string; safe: boolean} | undefined;
        if (click) openLinkRef.current(click.url, click.safe);
      }),
    [engine],
  );

  if (covered) return null;
  return (
    <>
      {pills && selection && !menuOpen && !composerOpen && <SelectionPill selection={selection} onOpenLink={url => openLink(url)} />}
      {tip && !menuOpen && !(tip.kind === 'hyperlink' && (tip.value === videoHover || tip.value === videoPlaying || tip.value === selection?.link?.value)) && <EngineHoverTip tip={tip} />}
    </>
  );
}
