import {createContext, useContext} from 'react';

const PortalRootContext = createContext<HTMLElement | null>(null);

export const PortalRootProvider = PortalRootContext.Provider;

export function usePortalRoot(): HTMLElement | undefined {
  return useContext(PortalRootContext) ?? undefined;
}
