import {useCallback, useEffect, useRef, useState} from 'react';
import {ChartIcon, ImageIcon, TableIcon, VideoIcon} from '@drime-docs/icons';
import {message, useTrans} from '../../../i18n';
import {cmd, type MenuNode} from '../../../commands/command';
import {useCommandRunner} from '../../../commands/command-context';
import {useEngine} from '../../../engine/engine-context';
import {LazyTableGridPicker} from '../../../shell/lazy-table-grid-picker';
import {LazyChartPicker} from '../../../charts/lazy-chart-picker';
import {ContextPanel} from '../../../shell/menus/context-panel';
import {useContextMenuDismiss} from '../../../shell/menus/context-menu-dismiss';

type PlaceholderKind = 'table' | 'chart' | 'image' | 'video';

interface PlaceholderAction {
  kind: PlaceholderKind;
  x: number;
  y: number;
  width: number;
  height: number;
  at: number;
}

const LABELS = {table: message('Table'), chart: message('Chart'), image: message('Image'), video: message('Video')};

const TOKENS: Record<string, string> = {
  fg: '--docs-fg-base',
  paper: '--docs-paper',
  primary: '--docs-primary',
  hover: '--docs-hover-opacity',
  selected: '--docs-selected-opacity',
  focus: '--docs-focus-opacity',
  divider: '--docs-divider-opacity',
  main: '--docs-text-main-opacity',
  muted: '--docs-text-muted-opacity',
  quick: '--docs-duration-quick',
  ease: '--docs-ease-out',
};

function ChartPick({close}: {close: () => void}) {
  const run = useCommandRunner();
  return (
    <LazyChartPicker
      onPick={type => {
        close();
        run('insert.placeholder-chart', type);
      }}
    />
  );
}

const NODES: Record<PlaceholderKind, MenuNode[]> = {
  table: [{type: 'custom', id: 'insert.placeholder-table-grid', render: close => <LazyTableGridPicker close={close} command="insert.placeholder-table" />}],
  chart: [{type: 'custom', id: 'insert.placeholder-chart-gallery', render: close => <ChartPick close={close} />}],
  image: [cmd('insert.placeholder-image-device'), cmd('insert.placeholder-image-url'), cmd('insert.placeholder-image-storage')],
  video: [],
};

export function PlaceholderActions() {
  const engine = useEngine();
  const run = useCommandRunner();
  const {trans} = useTrans();
  const icons = useRef<HTMLDivElement>(null);
  const [action, setAction] = useState<PlaceholderAction | null>(null);

  useEffect(() => {
    const holder = icons.current;
    if (!holder) return;
    const send = () => {
      const style = getComputedStyle(holder);
      const tokens = Object.fromEntries(Object.entries(TOKENS).map(([key, name]) => [key, style.getPropertyValue(name).trim()]));
      tokens.font = style.fontFamily;
      const markup = (kind: PlaceholderKind) => holder.querySelector(`[data-kind="${kind}"]`)?.innerHTML ?? '';
      void engine.client
        .host('placeholderSkin', {
          icons: {table: markup('table'), chart: markup('chart'), image: markup('image'), ...(engine.host.videos ? {video: markup('video')} : {})},
          labels: {table: trans(LABELS.table), chart: trans(LABELS.chart), image: trans(LABELS.image), video: trans(LABELS.video)},
          tokens,
        })
        .catch(() => {});
    };
    if (engine.store.get('slide:state')) send();
    let delivered = !!engine.store.get('slide:state');
    const off = engine.store.subscribe('slide:state', () => {
      if (delivered) return;
      delivered = true;
      send();
    });
    const observer = new MutationObserver(send);
    observer.observe(document.documentElement, {attributes: true, attributeFilter: ['class', 'data-theme', 'style']});
    return () => {
      off();
      observer.disconnect();
    };
  }, [engine, trans]);

  useEffect(
    () =>
      engine.store.subscribe('slide:placeholder-action', () => {
        const next = (engine.store.get('slide:placeholder-action')?.[0] as PlaceholderAction | undefined) ?? null;
        if (next?.kind === 'video') {
          run('insert.placeholder-video');
          void engine.client.host('placeholderDone').catch(() => {});
          return;
        }
        setAction(next);
      }),
    [engine, run],
  );

  const close = useCallback(() => {
    setAction(previous => {
      if (previous) {
        void engine.client.host('placeholderDone').catch(() => {});
        engine.focus();
      }
      return null;
    });
  }, [engine]);

  useContextMenuDismiss(engine, !!action, close);

  return (
    <>
      <div ref={icons} hidden aria-hidden>
        <span data-kind="table">
          <TableIcon size={24} />
        </span>
        <span data-kind="chart">
          <ChartIcon size={24} />
        </span>
        <span data-kind="image">
          <ImageIcon size={24} />
        </span>
        <span data-kind="video">
          <VideoIcon size={24} />
        </span>
      </div>
      {action && <ContextPanel key={action.at} x={action.x} y={action.y + action.height + 6} nodes={NODES[action.kind]} onClose={close} />}
    </>
  );
}

export function preloadPlaceholderActions() {
  LazyTableGridPicker.preload();
  LazyChartPicker.preload();
}
