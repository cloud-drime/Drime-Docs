import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {OpenState} from '../../src/shell/open-state';
import {EngineClient} from '../../src/engine/engine-client';
import {EngineStore} from '../../src/engine/engine-store';
import {EngineProvider, type EngineHandle} from '../../src/engine/engine-context';
import {DocsHostProvider, type DocsHost} from '../../src/host';

(globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;

const ENGINE_ORIGIN = 'http://engine.test';

let root: Root | null = null;
let container: HTMLElement;

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  container.remove();
});

function mount() {
  const openHome = vi.fn();
  const host = {
    locale: 'en',
    isDarkMode: false,
    brand: {name: 'Docs', storageName: 'Storage'},
    navigation: {openHome, openFolder() {}, openFile() {}},
  } as unknown as DocsHost;
  const store = new EngineStore();
  const client = new EngineClient(ENGINE_ORIGIN);
  const engineWindow = {postMessage() {}} as unknown as Window;
  client.attach(engineWindow);
  client.connect();
  const engine: EngineHandle = {client, store, host, fileId: 1, frame: () => null, focus() {}, restoreFocus() {}};
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  act(() =>
    root!.render(
      <DocsHostProvider host={host}>
        <EngineProvider value={engine}>
          <OpenState />
        </EngineProvider>
      </DocsHostProvider>,
    ),
  );
  const fromEngine = (data: object) =>
    act(() => {
      window.dispatchEvent(new MessageEvent('message', {data: {protocol: 'drime-docs/1', ...data}, origin: ENGINE_ORIGIN, source: engineWindow}));
    });
  return {
    openHome,
    status: (status: string) => act(() => store.set('docs:engine-status', status)),
    fromEngine,
    alert: () => container.querySelector('[role="alert"]'),
    button: (text: string) => [...container.querySelectorAll('button')].find(button => button.textContent?.includes(text)),
  };
}

describe('open state', () => {
  it('keeps the loader while the engine opens', () => {
    const view = mount();
    view.status('loading');
    view.status('opening');
    expect(view.alert()).toBeNull();
  });

  it('turns a failed boot into an error with Back and Try again', () => {
    const view = mount();
    view.status('opening');
    view.status('failed');
    expect(view.alert()?.textContent).toContain('This file could not be loaded.');
    act(() => view.button('Back to Storage')!.click());
    expect(view.openHome).toHaveBeenCalledTimes(1);
    expect(view.button('Try again')).toBeDefined();
  });

  it('explains a signature the engine refused', () => {
    const view = mount();
    view.fromEngine({type: 'file:error', name: 'VKeyEncrypt', critical: true});
    expect(view.alert()?.textContent).toContain('This file could not be loaded.');
  });

  it('keeps the specific reason of a critical file error over the boot failure', () => {
    const view = mount();
    view.fromEngine({type: 'file:error', name: 'ConvertationOpenLimitError', critical: true});
    view.status('failed');
    expect(view.alert()?.textContent).toContain('This file is too large for the editor.');
  });

  it('says the engine could not fetch the file, not that it is damaged', () => {
    const view = mount();
    view.fromEngine({type: 'file:error', name: 'DownloadError', critical: true});
    expect(view.alert()?.textContent).toContain('The editor could not fetch this file. Try again.');
  });

  it('ignores errors that are not critical', () => {
    const view = mount();
    view.fromEngine({type: 'file:error', name: 'Warning', critical: false});
    expect(view.alert()).toBeNull();
  });
});
