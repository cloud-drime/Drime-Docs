import {createContext, ReactNode, useCallback, useContext, useLayoutEffect, useRef} from 'react';
import {I18nProvider} from '../i18n';
import {DocsUiProvider, setToastSink} from '../ui';
import type {DocsHost} from './docs-host';

const DocsHostContext = createContext<DocsHost | null>(null);

export function DocsHostProvider({host, children}: {host: DocsHost; children: ReactNode}) {
  useLayoutEffect(() => {
    setToastSink(host.toast ?? null);
    return () => setToastSink(null);
  }, [host.toast]);

  return (
    <DocsHostContext.Provider value={host}>
      <I18nProvider locale={host.locale} translate={host.translate}>
        <DocsUiProvider toaster={!host.toast} tooltip={host.ui?.Tooltip} avatarPaint={host.ui?.avatarPaint}>
          {children}
        </DocsUiProvider>
      </I18nProvider>
    </DocsHostContext.Provider>
  );
}

export function useDocsHost(): DocsHost {
  const host = useContext(DocsHostContext);
  if (!host) throw new Error('useDocsHost needs a DocsHostProvider above it.');
  return host;
}

export function useLatestHost(): () => DocsHost {
  const host = useDocsHost();
  const ref = useRef(host);
  ref.current = host;
  return useCallback(() => ref.current, []);
}

export function useIsDarkMode(): boolean {
  return useDocsHost().isDarkMode;
}
