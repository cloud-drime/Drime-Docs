import {useEffect, useRef} from 'react';
import {useIsDarkMode} from '../../../host';
import {useCommandRunner} from '../../../commands/command-context';
import {type EngineHandle, useEngine, useEngineValue} from '../../../engine/engine-context';
import {usePhone} from '../../../shell/responsive';
import {FIT_PAGE_ZOOM, FIT_WIDTH_ZOOM} from '../file/preferences';

function usePhoneFit(engine: EngineHandle) {
  const phone = usePhone();
  const ready = useEngineValue('docs:engine-status', args => args[0] === 'ready', false);
  useEffect(() => {
    if (!phone || !ready) return;
    const call = (method: string, ...args: unknown[]) => void engine.client.call(method, ...args).catch(() => {});
    call('zoomFitToWidth');
    return () => {
      const zoom = (engine.store.get('docs:preferences')?.[0] as {zoom?: number} | undefined)?.zoom ?? 100;
      if (zoom === FIT_PAGE_ZOOM) call('zoomFitToPage');
      else if (zoom === FIT_WIDTH_ZOOM) call('zoomFitToWidth');
      else call('zoom', zoom > 0 ? zoom : 100);
    };
  }, [engine, phone, ready]);
}

export function DocsViewRuntime() {
  const engine = useEngine();
  const runCommand = useCommandRunner();
  const dark = useIsDarkMode();
  const darkRef = useRef(dark);
  darkRef.current = dark;
  const hostLoaded = useRef(false);
  usePhoneFit(engine);

  useEffect(() => {
    const applySkin = () => void engine.client.host('applySkin', {dark: darkRef.current}).catch(() => {});
    return engine.client.onLifecycle(message => {
      if (message.type === 'loaded' || message.type === 'ready') {
        hostLoaded.current = true;
        applySkin();
      } else if (message.type === 'shortcut' && message.id.startsWith('view.')) {
        runCommand(message.id);
      }
    });
  }, [engine, runCommand]);

  useEffect(() => {
    if (hostLoaded.current) void engine.client.host('applySkin', {dark}).catch(() => {});
  }, [engine, dark]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
      const key = event.key.toLowerCase();
      if (key !== 'f' && key !== 'h') return;
      event.preventDefault();
      runCommand(key === 'f' ? 'view.find' : 'view.replace');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [runCommand]);

  return null;
}
