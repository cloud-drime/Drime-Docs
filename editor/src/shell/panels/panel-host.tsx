import React, {ComponentType, ReactNode, useCallback, useEffect, useMemo, useState} from 'react';
import {AnimatePresence, m} from 'framer-motion';
import clsx from 'clsx';
import {Trans} from '../../i18n';
import {Button, SIDE_BUBBLE_TRANSITION, SideBubbleSlide} from '../../ui';
import {PanelHeader, PanelScopeProvider} from './panel-header';
import {MIN_DOCUMENT_WIDTH, PANEL_WIDTH, PanelResizeHandle, usePanelWidths} from './panel-resize';
import {matches, PHONE_QUERY, usePhone} from '../responsive';
import {useEngine} from '../../engine/engine-context';

interface PanelState {
  left: string | null;
  right: string | null;
}

const LEFT_PANELS = new Set(['navigation', 'thumbnails']);
const SHELL_PADDING = 16;
const PANEL_GAP = 8;

function useOverlayPanels(open: number) {
  const [width, setWidth] = useState(() => window.innerWidth);
  useEffect(() => {
    const onResize = () => setWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return open > 0 && width - open * PANEL_WIDTH < MIN_DOCUMENT_WIDTH;
}

export function usePanels() {
  const [panels, setPanels] = useState<PanelState>({left: null, right: null});

  const toggle = useCallback((id: string) => {
    const side = LEFT_PANELS.has(id) ? 'left' : 'right';
    const single = matches(PHONE_QUERY);
    setPanels(current => {
      const next = current[side] === id ? null : id;
      if (single && next) return side === 'left' ? {left: next, right: null} : {left: null, right: next};
      return {...current, [side]: next};
    });
  }, []);

  const close = useCallback((id: string) => {
    setPanels(current => ({
      left: current.left === id ? null : current.left,
      right: current.right === id ? null : current.right,
    }));
  }, []);

  return useMemo(() => ({panels, toggle, close}), [panels, toggle, close]);
}

function PanelColumn({
  id,
  registry,
  side,
  overlay,
  onClose,
  width = PANEL_WIDTH,
  reserved = 0,
  onResize,
  sheet = false,
}: {
  id: string | null;
  registry: Record<string, ComponentType>;
  side: 'left' | 'right';
  overlay: boolean;
  onClose: (id: string) => void;
  width?: number;
  reserved?: number;
  onResize?: (id: string, width: number | null) => void;
  sheet?: boolean;
}) {
  const Panel = id ? registry[id] : null;
  const maxWidth = sheet ? 'none' : overlay ? 'calc(100vw - 48px)' : reserved ? `max(${PANEL_WIDTH}px, calc(100vw - ${reserved}px))` : '45vw';
  const body = id && Panel && (
    <PanelScopeProvider value={{id, side, close: () => onClose(id)}}>
      <div className={clsx('relative flex h-full min-h-0 flex-shrink-0', sheet && 'w-full')}>
        {onResize && !sheet && <PanelResizeHandle width={width} overlay={overlay} onResize={next => onResize(id, next)} />}
        <aside
          data-office-panel={id}
          data-sheet={sheet || undefined}
          className={clsx(
            'office-side-bubble office-bubble flex h-full min-h-0 flex-shrink-0 flex-col overflow-hidden bg-paper text-main lg:rounded-2xl lg:border',
            sheet ? 'border-0' : side === 'left' ? 'max-lg:border-r' : 'max-lg:border-l',
            overlay && !sheet && 'shadow-2xl',
          )}
          style={{width: sheet ? '100%' : `${width}px`, maxWidth}}
        >
          <div className="docs-scrollbar flex min-h-0 flex-auto flex-col overflow-y-auto">
            <PanelErrorBoundary>
              <Panel />
            </PanelErrorBoundary>
          </div>
        </aside>
      </div>
    </PanelScopeProvider>
  );
  const shift = side === 'left' ? -24 : 24;
  return (
    <AnimatePresence initial={false}>
      {body &&
        (overlay ? (
          <m.div
            key={`${id}-overlay`}
            className={clsx('absolute inset-y-0 z-30 flex', sheet ? 'inset-x-0' : side === 'left' ? 'left-0' : 'right-0')}
            initial={{x: shift, opacity: 0}}
            animate={{x: 0, opacity: 1}}
            exit={{x: shift, opacity: 0}}
            transition={SIDE_BUBBLE_TRANSITION}
          >
            {body}
          </m.div>
        ) : (
          <SideBubbleSlide key={id}>{body}</SideBubbleSlide>
        ))}
    </AnimatePresence>
  );
}

export function PanelLayout({
  panels,
  registry,
  onClose,
  children,
}: {
  panels: PanelState;
  registry: Record<string, ComponentType>;
  onClose: (id: string) => void;
  children: ReactNode;
}) {
  const open = Number(!!panels.left) + Number(!!panels.right);
  const phone = usePhone();
  const overlay = useOverlayPanels(open) || phone;
  const engine = useEngine();
  const covered = phone && open > 0;
  useEffect(() => {
    engine.store.set('docs:sheet-open', covered);
  }, [engine, covered]);
  const {widths, save} = usePanelWidths();
  const reserved = MIN_DOCUMENT_WIDTH + SHELL_PADDING + PANEL_GAP * open + (panels.left ? PANEL_WIDTH : 0);
  return (
    <div className="office-panel-row relative flex min-h-0 flex-auto gap-8 max-lg:gap-0">
      <PanelColumn id={panels.left} registry={registry} side="left" overlay={overlay} sheet={phone} onClose={onClose} />
      <main data-office-document className="office-document office-bubble relative min-h-0 min-w-0 flex-auto overflow-hidden lg:rounded-2xl lg:border">
        {children}
      </main>
      <PanelColumn
        id={panels.right}
        registry={registry}
        side="right"
        overlay={overlay}
        sheet={phone}
        onClose={onClose}
        width={(panels.right && widths[panels.right]) || PANEL_WIDTH}
        reserved={reserved}
        onResize={save}
      />
    </div>
  );
}

class PanelErrorBoundary extends React.Component<{children: ReactNode}, {failed: boolean}> {
  state = {failed: false};

  static getDerivedStateFromError() {
    return {failed: true};
  }

  componentDidCatch(error: unknown) {
    console.error('Panel crashed', error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <>
        <PanelHeader title={<Trans message="Something went wrong" />} />
        <div className="flex flex-auto items-center justify-center p-20">
          <Button variant="outline" size="sm" onClick={() => this.setState({failed: false})}>
            <Trans message="Try again" />
          </Button>
        </div>
      </>
    );
  }
}
