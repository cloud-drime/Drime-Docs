import {useSyncExternalStore} from 'react';
import type {MessageDescriptor} from '../../../i18n';
import {lazyComponent} from '../../../shell/deferred';

export const SELECTION_DIALOG = {none: 0, chart: 2, function: 9} as const;

export interface PickRequest {
  type: number;
  value: string;
  title: MessageDescriptor;
  wizard?: {values: string[]; index: number};
  resolve: (value: string | null) => void;
}

let current: PickRequest | null = null;
const listeners = new Set<() => void>();

function publish(next: PickRequest | null) {
  current = next;
  listeners.forEach(listener => listener());
}

export function pickRange(request: Omit<PickRequest, 'resolve'>): Promise<string | null> {
  current?.resolve(null);
  return new Promise(resolve => publish({...request, resolve}));
}

export function settlePick(request: PickRequest, result: string | null) {
  if (current === request) publish(null);
  request.resolve(result);
}

export const RangeBar = lazyComponent(() => import('./range-bar').then(module => module.RangeBar));

function useRequest() {
  return useSyncExternalStore(
    listener => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    () => current,
  );
}

export function RangePickerHost() {
  const request = useRequest();
  if (!request) return null;
  return <RangeBar key={String(request.resolve)} request={request} />;
}
