import type {EngineHandle} from '../../../engine/engine-context';

export const PRESENTER_KEY = 'motion:presenter';

export function openPresenter(engine: EngineHandle, from: 'current' | 'beginning' = 'current') {
  const existing = engine.store.get(PRESENTER_KEY)?.[0] as Window | null | undefined;
  const target = existing && !existing.closed ? existing : window.open('', 'docs-presenter', 'popup,width=1280,height=800');
  if (target) {
    engine.store.set(PRESENTER_KEY, target);
    target.focus();
  }
  if (engine.store.get('slide:show')?.[0]) return Promise.resolve(true);
  return engine.client.host('presentStart', from);
}
