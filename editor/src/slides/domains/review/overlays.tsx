import {useEffect, useState} from 'react';
import {createPortal} from 'react-dom';
import {useEngine, useEngineEvent, useEngineOpened} from '../../../engine/engine-context';
import {useCommandRunner} from '../../../commands/command-context';
import {lazyComponent} from '../../../shell/deferred';

export const OverlayCards = lazyComponent(() => import('./overlay-cards').then(module => module.OverlayCards));

export function SlidesReviewOverlays() {
  const engine = useEngine();
  const opened = useEngineOpened();
  const run = useCommandRunner();
  const [hostEl, setHostEl] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setHostEl(engine.frame()?.parentElement ?? null);
  }, [engine]);

  useEngineEvent('slide:review-shortcut', (shortcut: {id: string} | undefined) => {
    if (shortcut) run(shortcut.id);
  });

  if (!hostEl || !opened) return null;
  return createPortal(<OverlayCards hostEl={hostEl} />, hostEl);
}
