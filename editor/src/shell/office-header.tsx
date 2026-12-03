import {type ComponentType, ReactNode, useState} from 'react';
import clsx from 'clsx';
import {DocumentFileIcon, HomeIcon, type IconProps, PresentationFileIcon, ShareSquareIcon, SpreadsheetFileIcon} from '@drime-docs/icons';
import {message, Trans, useTrans} from '../i18n';
import {Button, IconButton, Skeleton, Tooltip} from '../ui';
import {type DocsFile, type EngineDocumentType, useDocsHost} from '../host';
import {useEngine} from '../engine/engine-context';
import {FileNameField} from './file-name-field';
import {useDocumentFavicon} from './document-favicon';
import {usePhone, useShort} from './responsive';

interface Props {
  product: EngineDocumentType;
  file: DocsFile | null;
  status: ReactNode;
  onRenamed: (name: string) => void;
  menubar: ReactNode;
  toolbar: ReactNode;
  toolbarEnd?: ReactNode;
  actions?: ReactNode;
}

const FILE_ICONS: Partial<Record<EngineDocumentType, ComponentType<IconProps>>> = {word: DocumentFileIcon, cell: SpreadsheetFileIcon, slide: PresentationFileIcon};

type HeaderLayout = 'desk' | 'phone' | 'line';

const LAYOUT: Record<HeaderLayout, {row: string; title: string; menu: string; actions: string; toolbar: string}> = {
  desk: {
    row: 'grid-cols-[minmax(0,1fr)_auto] gap-x-10 px-10 pt-8',
    title: 'col-start-1 row-start-1',
    menu: 'col-start-1 row-start-2',
    actions: 'col-start-2 row-span-2 row-start-1 gap-8',
    toolbar: 'gap-8 px-8 pb-8 pt-6',
  },
  phone: {
    row: 'grid-cols-[minmax(0,1fr)_auto] gap-x-6 px-6 pt-8',
    title: 'col-start-1 row-start-1',
    menu: 'col-span-2 col-start-1 row-start-2',
    actions: 'col-start-2 row-start-1 gap-4',
    toolbar: 'gap-4 px-4 pb-6 pt-4',
  },
  line: {
    row: 'grid-cols-[minmax(0,auto)_minmax(0,1fr)_auto] gap-x-8 px-6 pt-4',
    title: 'col-start-1 row-start-1 max-w-[38vw]',
    menu: 'col-start-2 row-start-1',
    actions: 'col-start-3 row-start-1 gap-4',
    toolbar: 'gap-4 px-4 pb-4 pt-2',
  },
};

function HomeButton() {
  const host = useDocsHost();
  const {trans} = useTrans();
  const [hover, setHover] = useState(false);
  const openHome = host.navigation.openHome;
  const logo = host.ui?.renderLogo?.();
  const label = message('Home');
  if (!openHome) return logo ? <span className="flex h-32 w-32 flex-shrink-0 items-center justify-center">{logo}</span> : null;
  return (
    <Tooltip label={<Trans {...label} />} placement="bottom">
      <button
        type="button"
        aria-label={trans(label)}
        data-office-home
        className="docs-press flex h-32 w-32 flex-shrink-0 items-center justify-center rounded-lg text-main outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-primary/40"
        onPointerEnter={() => setHover(true)}
        onPointerLeave={() => setHover(false)}
        onFocus={() => setHover(true)}
        onBlur={() => setHover(false)}
        onClick={() => openHome()}
      >
        <span className="docs-icon-swap" data-state={hover || !logo ? 'b' : 'a'}>
          {logo && (
            <span className="docs-icon" data-icon="a">
              {logo}
            </span>
          )}
          <span className="docs-icon" data-icon="b">
            <HomeIcon size={19} />
          </span>
        </span>
      </button>
    </Tooltip>
  );
}

export function OfficeHeader({product, file, status, onRenamed, menubar, toolbar, toolbarEnd, actions}: Props) {
  const host = useDocsHost();
  const engine = useEngine();
  const artwork = host.ui?.headerArtwork?.[product];
  const openShareDialog = host.ui?.openShareDialog;
  const FileIcon = FILE_ICONS[product];
  const phone = usePhone();
  const short = useShort();
  const layout: HeaderLayout = short ? 'line' : phone ? 'phone' : 'desk';
  const compact = layout !== 'desk';
  const {trans} = useTrans();
  useDocumentFavicon(product);
  const share = async () => {
    if (!file) return;
    const result = await openShareDialog?.(file);
    if (result && result.renamedTo) onRenamed(result.renamedTo);
    engine.restoreFocus();
  };

  return (
    <header
      data-office-header
      data-engine-focus="release"
      data-office-product={product}
      className="office-header office-bubble relative z-chrome flex flex-shrink-0 flex-col bg-paper text-main max-lg:border-b lg:rounded-2xl lg:border"
    >
      {artwork && (
        <div aria-hidden className="office-header-art pointer-events-none absolute inset-0 overflow-hidden lg:rounded-[15px]">
          <img src={artwork} alt="" className="absolute right-0 top-0 h-auto max-w-none select-none" draggable={false} />
        </div>
      )}
      <div className={clsx('relative grid items-center', LAYOUT[layout].row)}>
        <div className={clsx('flex h-32 min-w-0 items-center gap-4', LAYOUT[layout].title)}>
          <HomeButton />
          {FileIcon && (
            <span data-office-file-icon className={clsx('flex h-32 flex-shrink-0 items-center justify-center', compact ? 'w-24' : 'w-28')}>
              <FileIcon size={compact ? 22 : 26} />
            </span>
          )}
          {file ? <FileNameField file={file} onRenamed={onRenamed} /> : <Skeleton size="h-24 w-[180px]" className="mx-8" />}
          {status}
        </div>
        <div className={clsx('flex h-28 min-w-0 items-center', LAYOUT[layout].menu)}>{menubar}</div>
        <div data-office-header-actions className={clsx('flex flex-shrink-0 items-center', LAYOUT[layout].actions)}>
          {actions}
          {openShareDialog &&
            (compact ? (
              <Tooltip label={<Trans message="Share" />} placement="bottom">
                <IconButton variant="flat" color="primary" size="xs" iconSize="sm" aria-label={trans(message('Share'))} data-office-share onClick={() => void share()}>
                  <ShareSquareIcon />
                </IconButton>
              </Tooltip>
            ) : (
              <Button variant="flat" color="primary" size="sm" data-office-share onClick={() => void share()}>
                <Trans message="Share" />
              </Button>
            ))}
          {host.ui?.renderUserMenu?.()}
        </div>
      </div>
      <div className={clsx('relative flex items-center', LAYOUT[layout].toolbar)}>
        {toolbar}
        {toolbarEnd}
      </div>
    </header>
  );
}
