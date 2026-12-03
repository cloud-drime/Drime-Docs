import React, {useMemo, useState} from 'react';
import {ChevronDownIcon, ChevronRightIcon} from '@drime-docs/icons';
import {message, Trans, useTrans} from '../../../../i18n';
import {PillTabs, TextField, toast, useDialogContext} from '../../../../ui';
import {useEngine} from '../../../../engine/engine-context';
import {UrlType} from '../asc';
import {TabPane} from '../../../../shell/engine-dialog';
import {CancelButton, Label, PrimaryButton, RefsDialog} from '../ui';

interface LinkAnchor {
  index: number;
  type: 'heading' | 'bookmark';
  level: number;
  name: string;
}

export interface LinkInfo {
  mode: 'add' | 'edit' | 'each';
  value: string;
  bookmark: string | null;
  text: string | null;
  tooltip: string;
  isTop: boolean;
  isHeading: boolean;
  selectedAnchor: number;
  anchors: LinkAnchor[];
  maxTooltip: number;
}

type Selection = 'top' | number | null;

const MAX_URL = 2083;

let lastInternal = false;

export function HyperlinkDialog({info}: {info: LinkInfo}) {
  const engine = useEngine();
  const {close} = useDialogContext();
  const {trans} = useTrans();
  const beginning = trans(message('Beginning of document'));

  const initialExternal = !info.bookmark ? !!info.value || !lastInternal : false;
  const initialSelection = (): Selection => {
    if (initialExternal) return null;
    if (info.isTop) return 'top';
    if (info.isHeading && info.selectedAnchor >= 0) return info.selectedAnchor;
    const match = info.anchors.find(anchor => anchor.type === 'bookmark' && anchor.name === info.bookmark);
    return match ? match.index : null;
  };

  const [external, setExternal] = useState(initialExternal);
  const [url, setUrl] = useState(initialExternal ? (info.value || '').replace(/ /g, '%20') : '');
  const [urlError, setUrlError] = useState<string | undefined>();
  const [selection, setSelection] = useState<Selection>(initialSelection);
  const displayDisabled = info.text === null;
  const [display, setDisplay] = useState(info.text ?? '');
  const [tooltip, setTooltip] = useState(info.tooltip);
  const [autoUpdate, setAutoUpdate] = useState(
    !displayDisabled && (info.text === '' || (initialExternal && (info.value || '').replace(/ /g, '%20') === (info.text ?? ''))),
  );
  const [textChanged, setTextChanged] = useState(false);

  const nameOf = (value: Selection) => {
    if (value === 'top') return beginning;
    if (value === null) return '';
    return info.anchors[value]?.name ?? '';
  };

  const pick = (value: Selection) => {
    setSelection(value);
    if (autoUpdate) {
      setDisplay(nameOf(value));
      setTextChanged(true);
    }
  };

  const switchTab = (toExternal: boolean) => {
    setExternal(toExternal);
    if (autoUpdate) {
      setDisplay(toExternal ? url : nameOf(selection));
      setTextChanged(true);
    }
  };

  const okDisabled = external ? url.trim() === '' : selection === null;

  const apply = async () => {
    if (okDisabled) return;
    if (external) {
      const trimmed = url.trim();
      if (trimmed.length > MAX_URL) {
        setUrlError(trans(message('This field is limited to 2083 characters')));
        return;
      }
      const type = await engine.client.call<number>('asc_getUrlType', trimmed);
      if (type === UrlType.Invalid) {
        setUrlError(trans(message('This field should be a URL in the format "http://www.example.com"')));
        return;
      }
    }
    if (!info.bookmark && !info.value) lastInternal = !external;

    const changed = !displayDisabled && (textChanged || display === '');
    const text = !changed ? null : display === '' || (external && autoUpdate) ? '' : display;
    const applied = await engine.client.host<boolean>('refsLinkApply', {
      mode: info.mode,
      external,
      url,
      anchor: selection,
      topName: beginning,
      text,
      tooltip,
    });
    if (!applied) toast.danger(message('A link cannot be added to this selection'));
    close(true);
  };

  return (
    <RefsDialog
      title={message('Link settings')}
      size="sm"
      footer={
        <>
          <CancelButton />
          <PrimaryButton label={message('OK')} onClick={apply} disabled={okDisabled} />
        </>
      }
    >
      <div className="flex flex-col gap-14">
        <PillTabs
          fullWidth
          size="sm"
          value={external ? 'external' : 'internal'}
          onChange={value => switchTab(value === 'external')}
          items={[
            {key: 'external', label: <Trans message="External link" />},
            {key: 'internal', label: <Trans message="Place in document" />},
          ]}
        />
        <div className="grid">
          <TabPane active={external}>
            <TextField
              autoFocus
              label={<Trans message="Link to" />}
              value={url}
              errorMessage={urlError}
              onChange={event => {
                const value = event.target.value;
                setUrl(value);
                setUrlError(undefined);
                if (autoUpdate) {
                  setDisplay(value);
                  setTextChanged(true);
                }
              }}
              onKeyDown={event => {
                if (event.key === 'Enter') void apply();
              }}
            />
          </TabPane>
          <TabPane active={!external}>
            <Label>
              <Trans message="Link to" />
            </Label>
            <AnchorTree anchors={info.anchors} beginning={beginning} selection={selection} onSelect={pick} onActivate={apply} />
          </TabPane>
        </div>
        <TextField
          label={<Trans message="Display" />}
          value={displayDisabled ? trans(message('Selected text')) : display}
          disabled={displayDisabled}
          onChange={event => {
            setDisplay(event.target.value);
            setAutoUpdate(event.target.value === '');
            setTextChanged(true);
          }}
        />
        <TextField
          label={<Trans message="Tooltip text" />}
          maxLength={info.maxTooltip}
          value={tooltip}
          onChange={event => setTooltip(event.target.value)}
        />
      </div>
    </RefsDialog>
  );
}

function AnchorTree({
  anchors,
  beginning,
  selection,
  onSelect,
  onActivate,
}: {
  anchors: LinkAnchor[];
  beginning: string;
  selection: Selection;
  onSelect: (value: Selection) => void;
  onActivate: () => void;
}) {
  const headings = useMemo(() => anchors.filter(anchor => anchor.type === 'heading'), [anchors]);
  const bookmarks = useMemo(() => anchors.filter(anchor => anchor.type === 'bookmark'), [anchors]);
  const selectedType = typeof selection === 'number' ? anchors[selection]?.type : null;
  const [open, setOpen] = useState({headings: selectedType === 'heading', bookmarks: selectedType === 'bookmark'});

  const row = (key: Selection, label: string, indent: number) => (
    <button
      key={String(key)}
      type="button"
      className={`block w-full truncate rounded-lg px-10 py-[5px] text-left text-sm ${selection === key ? 'bg-selected' : 'hover:bg-hover'}`}
      style={{paddingLeft: 10 + indent * 16}}
      onClick={() => onSelect(key)}
      onDoubleClick={onActivate}
    >
      {label.trim()}
    </button>
  );

  const group = (id: 'headings' | 'bookmarks', label: React.ReactNode, empty: boolean, rows: React.ReactNode) => (
    <div>
      <button
        type="button"
        disabled={empty}
        className="flex w-full items-center gap-4 rounded-lg px-[6px] py-[5px] text-left text-sm font-medium enabled:hover:bg-hover disabled:text-disabled"
        onClick={() => setOpen(state => ({...state, [id]: !state[id]}))}
      >
        {open[id] && !empty ? <ChevronDownIcon size="xs" /> : <ChevronRightIcon size="xs" />}
        {label}
      </button>
      {open[id] && !empty && rows}
    </div>
  );

  return (
    <div className="docs-scrollbar h-[176px] overflow-y-auto rounded-lg bg-chip p-4">
      {row('top', beginning, 0)}
      {group(
        'headings',
        <Trans message="Headings" />,
        headings.length === 0,
        headings.map(heading => row(heading.index, heading.name, heading.level)),
      )}
      {group(
        'bookmarks',
        <Trans message="Bookmarks" />,
        bookmarks.length === 0,
        bookmarks.map(bookmark => row(bookmark.index, bookmark.name, 1)),
      )}
    </div>
  );
}
