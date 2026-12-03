import {useEffect, useRef, useState} from 'react';
import clsx from 'clsx';
import {message, MessageDescriptor, Trans, useTrans} from '../../../i18n';
import {DialogTrigger, MENU_ROW_RADIUS, SearchField} from '../../../ui';
import {CheckIcon, ChevronRightIcon} from '@drime-docs/icons';
import {OfficePopoverSurface} from '../../../shell/toolbar/office-popover-surface';
import {useEngine, useEngineCall, useEngineValue} from '../../../engine/engine-context';
import {OptionRow, MenuHeading} from '../../../shell/menus/option-row';
import {useHomeState} from './home-state';
import {BUILT_IN, type EngineStyle, StyleName, StylePreview, useStyles} from './style-controls';
import {openCreateStyleDialog} from './create-style-dialog';
import {resetStyles} from './paragraph-styles';
import {useDocsHost} from '../../../host';

const ROW = clsx('flex w-full items-center gap-4 pr-4 outline-none hover:bg-hover', MENU_ROW_RADIUS);
const SEPARATOR = '-mx-5 my-5 border-t border-divider';
const FLYOUT_OPEN_DELAY = 120;
const FLYOUT_CLOSE_DELAY = 200;

const PRIMARY_STYLES = ['Normal', 'Title', 'Subtitle', 'Heading 1', 'Heading 2', 'Heading 3'];

function useHoverFlyout() {
  const [open, setOpen] = useState(false);
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const show = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(true), FLYOUT_OPEN_DELAY);
  };
  const hide = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(false), FLYOUT_CLOSE_DELAY);
  };
  return {open, setOpen, show, hide};
}

function RowCheck({checked}: {checked: boolean}) {
  return <span className="flex h-20 w-20 flex-shrink-0 items-center justify-center pl-4">{checked && <CheckIcon size="sm" />}</span>;
}

function RowChevron() {
  return (
    <span aria-hidden className="flex h-28 w-20 flex-shrink-0 items-center justify-center text-muted">
      <ChevronRightIcon size="xs" />
    </span>
  );
}

function StyleRow({style, current, close, hasParagraph}: {style: EngineStyle; current: boolean; close: () => void; hasParagraph: boolean}) {
  const call = useEngineCall();
  const engine = useEngine();
  const {open, setOpen, show, hide} = useHoverFlyout();
  const rowRef = useRef<HTMLDivElement>(null);
  const {trans} = useTrans();

  const apply = () => {
    close();
    void engine.client.host('homeParagraphStyle', style.name);
  };

  const extra = style.isDefault ? (style.changed ? message('Reset style') : null) : message('Delete style');

  return (
    <div
      ref={rowRef}
      className={clsx(ROW, open && 'bg-hover')}
      onPointerEnter={show}
      onPointerLeave={hide}
      onContextMenu={event => {
        event.preventDefault();
        setOpen(true);
      }}
    >
      <RowCheck checked={current} />
      <button type="button" role="menuitemradio" aria-checked={current} data-style={style.name} aria-label={trans(BUILT_IN[style.name] ?? message(style.name))} className="flex min-h-[40px] min-w-0 flex-auto items-center py-8 text-main outline-none" onClick={apply}>
        <StylePreview style={style} />
      </button>
      <RowChevron />
      <DialogTrigger type="popover" placement="right-start" offset={6} isOpen={open} onClose={() => setOpen(false)} triggerRef={rowRef} moveFocusToDialog={false} returnFocusToTrigger={false}>
        <OfficePopoverSurface minWidth={268}>
          <div onPointerEnter={show} onPointerLeave={hide}>
            <OptionRow label={<Trans message="Apply style" />} onSelect={apply} />
            <OptionRow
              label={<Trans message="Update style to match selection" />}
              disabled={!hasParagraph}
              onSelect={() => {
                setOpen(false);
                close();
                void engine.client.host('homeStyleUpdate', style.name);
              }}
            />
            {extra && (
              <>
                <div role="separator" className={SEPARATOR} />
                <OptionRow
                  label={<Trans {...extra} />}
                  onSelect={() => {
                    setOpen(false);
                    void call('asc_RemoveStyle', style.name);
                  }}
                />
              </>
            )}
          </div>
        </OfficePopoverSurface>
      </DialogTrigger>
    </div>
  );
}

function matchesQuery(style: EngineStyle, query: string, trans: (descriptor: MessageDescriptor) => string) {
  const label = BUILT_IN[style.name] ? trans(BUILT_IN[style.name]) : style.name;
  return label.toLowerCase().includes(query) || style.name.toLowerCase().includes(query);
}

function MoreStylesRow({styles, currentName, close, hasParagraph}: {styles: EngineStyle[]; currentName: string; close: () => void; hasParagraph: boolean}) {
  const {open, setOpen, show, hide} = useHoverFlyout();
  const rowRef = useRef<HTMLDivElement>(null);
  const call = useEngineCall();
  const {trans} = useTrans();
  const [query, setQuery] = useState('');
  const currentRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const holdsCurrent = styles.some(style => style.name === currentName);
  const hasCustom = styles.some(style => !style.isDefault);
  const needle = query.trim().toLowerCase();
  const shown = needle ? styles.filter(style => matchesQuery(style, needle, trans)) : styles;

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const frame = requestAnimationFrame(() => {
      const list = listRef.current;
      const item = currentRef.current;
      if (list && item) list.scrollTop = item.offsetTop - (list.clientHeight - item.offsetHeight) / 2;
    });
    return () => cancelAnimationFrame(frame);
  }, [open]);

  return (
    <div
      ref={rowRef}
      className={clsx(ROW, 'h-40', open && 'bg-hover')}
      onPointerEnter={show}
      onPointerLeave={hide}
    >
      <RowCheck checked={holdsCurrent} />
      <button
        type="button"
        role="menuitem"
        aria-haspopup="menu"
        aria-expanded={open}
        data-style-more
        className="flex min-w-0 flex-auto items-center gap-8 pl-10 text-left text-sm text-main outline-none"
        onClick={() => setOpen(true)}
      >
        <span className="min-w-0 flex-auto truncate">
          <Trans message="More styles" />
        </span>
        {holdsCurrent && (
          <span className="max-w-[96px] flex-shrink-0 truncate text-xs text-muted">
            <StyleName name={currentName} />
          </span>
        )}
      </button>
      <RowChevron />
      <DialogTrigger type="popover" placement="right-start" offset={6} isOpen={open} onClose={() => setOpen(false)} triggerRef={rowRef} moveFocusToDialog={false} returnFocusToTrigger={false}>
        <OfficePopoverSurface width={300}>
          <div className="flex flex-col" onPointerEnter={show} onPointerLeave={hide}>
            <div className="p-4 pb-6">
              <SearchField value={query} onChange={setQuery} placeholder={trans(message('Search styles'))} />
            </div>
            <div ref={listRef} className="docs-scrollbar relative overflow-y-auto" style={{maxHeight: 320}}>
              {shown.map(style => (
                <div key={style.name} ref={style.name === currentName ? currentRef : undefined}>
                  <StyleRow style={style} current={style.name === currentName} close={close} hasParagraph={hasParagraph} />
                </div>
              ))}
              {!shown.length && (
                <MenuHeading>
                  <Trans message="No styles found" />
                </MenuHeading>
              )}
            </div>
            {hasCustom && (
              <>
                <div role="separator" className={SEPARATOR} />
                <OptionRow
                  label={<Trans message="Delete all custom styles" />}
                  onSelect={() => {
                    setOpen(false);
                    close();
                    void call('asc_RemoveAllCustomStyles');
                  }}
                />
              </>
            )}
          </div>
        </OfficePopoverSurface>
      </DialogTrigger>
    </div>
  );
}

export function StyleList({close}: {close: () => void}) {
  const styles = useStyles();
  const engine = useEngine();
  const host = useDocsHost();
  const currentName = useEngineValue('asc_onParaStyleName', args => (args[0] as string) ?? '', '');
  const hasParagraph = useHomeState(state => state.inPara);
  const allDefaultsPristine = styles.every(item => !item.changed);
  const primary = PRIMARY_STYLES.map(name => styles.find(style => style.name === name)).filter((style): style is EngineStyle => !!style);
  const others = styles.filter(style => !PRIMARY_STYLES.includes(style.name));

  if (!styles.length) {
    return (
      <MenuHeading>
        <Trans message="Styles are loading" />
      </MenuHeading>
    );
  }

  return (
    <div className="flex flex-col" data-style-picker>
      {primary.map(style => (
        <StyleRow key={style.name} style={style} current={style.name === currentName} close={close} hasParagraph={hasParagraph} />
      ))}
      {!!others.length && <MoreStylesRow styles={others} currentName={currentName} close={close} hasParagraph={hasParagraph} />}
      <div role="separator" className={SEPARATOR} />
      <OptionRow
        label={<Trans message="New style from selection" />}
        disabled={!hasParagraph}
        onSelect={() => {
          close();
          void openCreateStyleDialog(engine);
        }}
      />
      <OptionRow
        label={<Trans message="Reset styles" />}
        disabled={allDefaultsPristine}
        onSelect={() => {
          close();
          void resetStyles(engine, host);
        }}
      />
    </div>
  );
}
