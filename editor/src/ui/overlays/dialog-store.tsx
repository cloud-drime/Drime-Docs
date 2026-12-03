import {ComponentType, useId, useMemo, useSyncExternalStore} from 'react';
import {DialogContextValue} from './dialog-context';
import {ModalLayer} from './modal-layer';

interface Entry {
  id: number;
  Component: ComponentType<object>;
  props: object;
  open: boolean;
  resolve: (value: unknown) => void;
}

const EXIT_MS = 200;

let entries: Entry[] = [];
let sequence = 0;
const listeners = new Set<() => void>();

function publish(next: Entry[]) {
  entries = next;
  listeners.forEach(listener => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function settle(id: number, value?: unknown) {
  const entry = entries.find(candidate => candidate.id === id);
  if (!entry?.open) return;
  publish(entries.map(candidate => (candidate.id === id ? {...candidate, open: false} : candidate)));
  entry.resolve(value);
  setTimeout(() => publish(entries.filter(candidate => candidate.id !== id)), EXIT_MS);
}

export function openDialog<P extends object, R = unknown>(Component: ComponentType<P>, props: P): Promise<R | undefined> {
  return new Promise(resolve => {
    publish([...entries, {id: ++sequence, Component: Component as ComponentType<object>, props, open: true, resolve: resolve as Entry['resolve']}]);
  });
}

export function closeDialog(value?: unknown) {
  const top = [...entries].reverse().find(entry => entry.open);
  if (top) settle(top.id, value);
}

export function hasOpenDialog() {
  return entries.some(entry => entry.open);
}

export function onDialogsCleared(listener: () => void) {
  let count = entries.length;
  return subscribe(() => {
    const previous = count;
    count = entries.length;
    if (previous > 0 && count === 0) listener();
  });
}

function StoredDialog({entry}: {entry: Entry}) {
  const labelId = useId();
  const formId = useId();
  const context = useMemo<DialogContextValue>(
    () => ({type: 'modal', close: value => settle(entry.id, value), isDismissable: true, returnFocus: false, labelId, formId}),
    [entry.id, labelId, formId],
  );
  const {Component, props} = entry;
  return (
    <ModalLayer open={entry.open} onDismiss={() => settle(entry.id)} context={context}>
      <Component {...props} />
    </ModalLayer>
  );
}

export function DialogOutlet() {
  const list = useSyncExternalStore(subscribe, () => entries, () => entries);
  return (
    <>
      {list.map(entry => (
        <StoredDialog key={entry.id} entry={entry} />
      ))}
    </>
  );
}
