import {type ReactNode, useEffect} from 'react';
import clsx from 'clsx';
import {ChevronLeftIcon, ChevronRightIcon, GridIcon} from '@drime-docs/icons';
import {message, Trans, useTrans} from '../i18n';
import {Tooltip} from '../ui';
import {useCommand} from '../commands/command-context';
import {useEngine, useEngineValue} from '../engine/engine-context';
import {lazyComponent} from '../shell/deferred';
import {matches, PHONE_QUERY, SHORT_QUERY, usePhone} from '../shell/responsive';
import {useSlideState} from './domains/slide-state';
import {useGridView} from './domains/view';

const SlideGrid = lazyComponent(() => import('./slides-grid').then(module => module.SlideGrid));

const NARROW_WIDTH = 900;
const RAIL_INSET = 8;
const RAIL_REACH = 96;

interface NotesBand {
  left: number;
  height: number;
}

const RAIL_BUTTON =
  'docs-press office-chrome-button flex h-32 items-center justify-center rounded-lg border border-divider text-main shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/40';

function RailButton({label, pressed, onClick, className, children}: {label: ReturnType<typeof message>; pressed?: boolean; onClick: () => void; className?: string; children: ReactNode}) {
  const {trans} = useTrans();
  return (
    <Tooltip label={<Trans {...label} />} placement="top">
      <button type="button" aria-label={trans(label)} aria-pressed={pressed} className={clsx(RAIL_BUTTON, className ?? 'w-32')} onMouseDown={event => event.preventDefault()} onClick={onClick}>
        {children}
      </button>
    </Tooltip>
  );
}

export function FilmstripRail() {
  const engine = useEngine();
  const phone = usePhone();
  const shown = useSlideState(state => state.thumbnails);
  const current = useSlideState(state => state.current);
  const count = useSlideState(state => state.count);
  const showing = useEngineValue('slide:show', args => !!args[0], false);
  const band = useEngineValue('slide:notes-band', args => (args[0] as NotesBand | undefined) ?? null, null, (a, b) => a?.left === b?.left && a?.height === b?.height);
  const grid = useCommand('view.grid');
  const toggle = () => void engine.client.host('slidePanes', {thumbnails: !shown});

  useEffect(() => {
    const panes: {thumbnails?: boolean; notes?: boolean} = {};
    if (window.innerWidth < NARROW_WIDTH) panes.thumbnails = false;
    if (matches(PHONE_QUERY) || matches(SHORT_QUERY)) panes.notes = false;
    if (Object.keys(panes).length) void engine.client.host('slidePanes', panes).catch(() => {});
  }, [engine]);

  useEffect(() => {
    if (phone && shown) void engine.client.host('slidePanes', {thumbnails: false}).catch(() => {});
  }, [engine, phone, shown]);

  if (showing) return null;
  const lifted = !!band && band.height > 0 && band.left < RAIL_REACH;
  return (
    <div data-filmstrip-rail className="absolute left-8 z-20 flex items-center gap-6" style={{bottom: lifted ? band.height + RAIL_INSET : RAIL_INSET}}>
      {phone ? (
        <RailButton label={message('Grid view')} pressed={grid.checked === true} onClick={() => grid.run()} className="gap-6 px-10 text-sm font-medium tabular-nums">
          <GridIcon size="sm" />
          {count > 0 && <Trans message=":current / :total" values={{current: Math.min(current + 1, count), total: count}} />}
        </RailButton>
      ) : (
        <>
          <RailButton label={message('Grid view')} pressed={grid.checked === true} onClick={() => grid.run()}>
            <GridIcon size="sm" />
          </RailButton>
          <RailButton label={shown ? message('Hide filmstrip') : message('Show filmstrip')} onClick={toggle}>
            {shown ? <ChevronLeftIcon size="sm" /> : <ChevronRightIcon size="sm" />}
          </RailButton>
        </>
      )}
    </div>
  );
}

export function GridLayer() {
  const open = useGridView();
  return open ? <SlideGrid /> : null;
}
