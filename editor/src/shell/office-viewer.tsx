import {type ReactNode, useCallback, useEffect, useRef, useState} from 'react';
import clsx from 'clsx';
import {Trans, useLocale} from '../i18n';
import type {DocsId, EngineDocumentType} from '../host';
import {EngineFrame} from '../engine/engine-frame';
import {useEngine, useEngineEvent, useEngineValue} from '../engine/engine-context';
import {shallowEqual} from '../engine/engine-store';
import type {EngineSubscription} from '../engine/engine-subscriptions';
import {Button} from '../ui';
import {PasswordField} from './file/password-field';
import {Loader} from './loader';

export interface OfficeViewerPage {
  current: number;
  count: number;
}

export interface OfficeViewerSheet {
  index: number;
  name: string;
}

export interface OfficeViewerControls {
  ready: boolean;
  percent: number;
  fitted: boolean;
  fitLabel: 'width' | 'page' | 'default';
  zoomIn(): void;
  zoomOut(): void;
  zoomTo(percent: number): void;
  fit(): void;
  page: OfficeViewerPage | null;
  goToPage(index: number): void;
  sheets: OfficeViewerSheet[] | null;
  activeSheet: number;
  showSheet(index: number): void;
}

export interface OfficeViewerProps {
  fileId: DocsId;
  documentType: EngineDocumentType;
  className?: string;
  controls?: (controls: OfficeViewerControls) => ReactNode;
}

export const VIEWER_ZOOM_STEPS = [25, 50, 75, 90, 100, 125, 150, 200, 300, 400];

const SUBSCRIPTIONS: Record<EngineDocumentType, EngineSubscription[]> = {
  word: [],
  cell: [{name: 'asc_onZoomChanged', coalesce: true}],
  slide: [],
};

const FIT_LABEL: Record<EngineDocumentType, OfficeViewerControls['fitLabel']> = {word: 'width', cell: 'default', slide: 'page'};

interface SlideState {
  count: number;
  current: number;
}

interface SheetState {
  active: number;
  sheets: {index: number; name: string; hidden: boolean}[];
}

export function OfficeViewer({fileId, documentType, className, controls}: OfficeViewerProps) {
  const lang = useLocale() || 'en';
  return (
    <EngineFrame fileId={fileId} documentType={documentType} lang={lang} mode="view" subscriptions={SUBSCRIPTIONS[documentType]} loading={<ViewerState />}>
      {frame => (
        <div className={clsx('relative h-full w-full overflow-hidden', className)}>
          {frame}
          <ViewerControls documentType={documentType} render={controls} />
        </div>
      )}
    </EngineFrame>
  );
}

function ViewerControls({documentType, render}: {documentType: EngineDocumentType; render?: (controls: OfficeViewerControls) => ReactNode}) {
  const controls = useViewerControls(documentType);
  return render && controls.ready ? <>{render(controls)}</> : null;
}

function useViewerControls(documentType: EngineDocumentType): OfficeViewerControls {
  const engine = useEngine();
  const ready = useEngineValue('docs:engine-status', args => args[0] === 'ready', false);
  const cellPercent = useEngineValue('asc_onZoomChanged', args => Math.round(Number(args[0] ?? 1) * 100), 100);
  const zoom = useEngineValue('asc_onZoomChange', args => ({percent: Math.round(Number(args[0] ?? 100)), type: Number(args[1] ?? 0)}), {percent: 100, type: 0}, shallowEqual);
  const pageCount = useEngineValue('asc_onCountPages', args => Number(args[0] ?? 0), 0);
  const pageCurrent = useEngineValue('asc_onCurrentPage', args => Number(args[0] ?? 0), 0);
  const slide = useEngineValue<SlideState | null>('slide:state', args => (args[0] as SlideState) ?? null, null, shallowEqual);
  const sheetState = useEngineValue<SheetState | null>('cell:sheets', args => (args[0] as SheetState) ?? null, null, shallowEqual);
  const [cellFitted, setCellFitted] = useState(true);

  const percent = documentType === 'cell' ? cellPercent : zoom.percent;
  const fitted = documentType === 'cell' ? cellFitted : zoom.type !== 0;

  const fit = useCallback(() => {
    if (documentType === 'word') void engine.client.call('zoomFitToWidth').catch(() => {});
    else if (documentType === 'slide') void engine.client.host('viewZoom', 'page').catch(() => {});
    else {
      setCellFitted(true);
      void engine.client.call('asc_setZoom', 1).catch(() => {});
    }
  }, [engine, documentType]);

  const zoomTo = useCallback(
    (value: number) => {
      if (documentType === 'word') void engine.client.call('zoom', value).catch(() => {});
      else if (documentType === 'slide') void engine.client.host('viewZoom', value).catch(() => {});
      else {
        setCellFitted(false);
        void engine.client.call('asc_setZoom', value / 100).catch(() => {});
      }
    },
    [engine, documentType],
  );

  const step = useCallback(
    (direction: 1 | -1) => {
      if (documentType === 'slide') {
        void engine.client.host('viewZoomStep', direction).catch(() => {});
        return;
      }
      const next = direction > 0 ? VIEWER_ZOOM_STEPS.find(value => value > percent) : [...VIEWER_ZOOM_STEPS].reverse().find(value => value < percent);
      if (next) zoomTo(next);
    },
    [engine, documentType, percent, zoomTo],
  );

  const target = useRef(percent);
  useEffect(() => {
    target.current = percent;
  }, [percent]);

  useEngineEvent('viewer:wheel', (delta: unknown) => {
    const min = VIEWER_ZOOM_STEPS[0];
    const max = VIEWER_ZOOM_STEPS[VIEWER_ZOOM_STEPS.length - 1];
    const next = Math.max(min, Math.min(max, Math.round(target.current * Math.exp(-Number(delta) * 0.0025))));
    if (!Number.isFinite(next) || next === target.current) return;
    target.current = next;
    zoomTo(next);
  });

  const fitted$ = useRef(fitted);
  fitted$.current = fitted;
  const fit$ = useRef(fit);
  fit$.current = fit;

  useEffect(() => {
    if (!ready) return;
    void engine.client.host('viewer').catch(() => {});
    if (documentType === 'slide') void engine.client.host('slidePanes', {thumbnails: false, notes: false}).catch(() => {});
    fit$.current();
  }, [engine, ready, documentType]);

  useEffect(() => {
    const frame = engine.frame();
    if (!ready || !frame || typeof ResizeObserver === 'undefined') return;
    let timer = 0;
    const observer = new ResizeObserver(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => fitted$.current && fit$.current(), 150);
    });
    observer.observe(frame);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, [engine, ready]);

  const page = documentType === 'word' ? (pageCount > 0 ? {current: pageCurrent, count: pageCount} : null) : documentType === 'slide' && slide ? {current: slide.current, count: slide.count} : null;
  const sheets = documentType === 'cell' && sheetState ? sheetState.sheets.filter(sheet => !sheet.hidden).map(({index, name}) => ({index, name})) : null;

  return {
    ready,
    percent,
    fitted,
    fitLabel: FIT_LABEL[documentType],
    zoomIn: () => step(1),
    zoomOut: () => step(-1),
    zoomTo,
    fit,
    page,
    goToPage: index => {
      if (documentType === 'word') void engine.client.call('goToPage', index).catch(() => {});
      else if (documentType === 'slide') void engine.client.host('slideGoTo', index).catch(() => {});
    },
    sheets,
    activeSheet: sheetState?.active ?? 0,
    showSheet: index => void engine.client.host('cellShowSheet', index).catch(() => {}),
  };
}

function ViewerState() {
  const engine = useEngine();
  const [fileFailed, setFileFailed] = useState(false);
  const [passwordAsked, setPasswordAsked] = useState(0);
  const bootFailed = useEngineValue('docs:engine-status', args => args[0] === 'failed', false);

  useEffect(
    () =>
      engine.client.onLifecycle(raw => {
        const event = raw as unknown as {type: string; critical?: boolean};
        if (event.type === 'file:error' && event.critical) setFileFailed(true);
        else if (event.type === 'file:password-required') setPasswordAsked(count => count + 1);
        else if (event.type === 'progress') setPasswordAsked(0);
      }),
    [engine],
  );

  return (
    <div className="absolute inset-0 flex items-center justify-center bg-paper">
      {fileFailed || bootFailed ? (
        <p role="alert" className="px-24 text-center text-sm text-muted">
          <Trans message="This file could not be loaded." />
        </p>
      ) : passwordAsked ? (
        <ViewerPassword key={passwordAsked} retry={passwordAsked > 1} />
      ) : (
        <Loader size="md" />
      )}
    </div>
  );
}

function ViewerPassword({retry}: {retry: boolean}) {
  const engine = useEngine();
  const [password, setPassword] = useState('');
  const [sent, setSent] = useState(false);
  const submit = () => {
    if (!password || sent) return;
    setSent(true);
    void engine.client.host('fileOpenWithPassword', password).catch(() => setSent(false));
  };
  return (
    <div className="flex w-full max-w-[360px] flex-col gap-16 px-24">
      <div>
        <p className="text-base font-semibold text-main">
          <Trans message="This document is protected" />
        </p>
        <p className="mt-4 text-sm text-muted">
          <Trans message="Enter the password to open it." />
        </p>
      </div>
      <PasswordField
        label={<Trans message="Password" />}
        value={password}
        onChange={setPassword}
        onEnter={submit}
        autoFocus
        errorMessage={retry ? <Trans message="That password is not correct." /> : undefined}
      />
      <Button variant="flat" color="primary" disabled={!password || sent} onClick={submit}>
        <Trans message="Open" />
      </Button>
    </div>
  );
}
