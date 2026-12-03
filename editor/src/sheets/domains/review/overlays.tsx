import {useEffect, useState} from 'react';
import {createPortal} from 'react-dom';
import {useEngine, useEngineEvent, useEngineOpened} from '../../../engine/engine-context';
import {useCommandRunner} from '../../../commands/command-context';
import {lazyComponent} from '../../../shell/deferred';
import {openLink} from './links';

export const OverlayCards = lazyComponent(() => import('./overlay-cards').then(module => module.OverlayCards));

export function SheetsReviewOverlays() {
  const engine = useEngine();
  const opened = useEngineOpened();
  const run = useCommandRunner();
  const [hostEl, setHostEl] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setHostEl(engine.frame()?.parentElement ?? null);
  }, [engine]);

  useEngineEvent('cell:review-shortcut', (shortcut: {id: string} | undefined) => {
    if (shortcut) run(shortcut.id);
  });
  useEngineEvent('cell:link-click', (click: {url: string; type: number} | undefined) => {
    if (click) void openLink(engine, click.url, click.type);
  });

  if (!hostEl || !opened) return null;
  return createPortal(<OverlayCards hostEl={hostEl} />, hostEl);
}
