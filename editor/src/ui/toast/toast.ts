import {MessageDescriptor} from '../../i18n';

export type ToastKind = 'neutral' | 'positive' | 'danger' | 'info' | 'loading';

export interface ToastAction {
  label: MessageDescriptor;
  action: () => void;
}

export interface ToastOptions {
  id?: string;
  duration?: number;
  action?: ToastAction;
}

export interface ToastRequest extends ToastOptions {
  id: string;
  kind: ToastKind;
  message: MessageDescriptor;
  shared: boolean;
}

export interface ToastSink {
  show: (toast: ToastRequest) => void;
  dismiss: (id: string) => void;
}

type ToastText = MessageDescriptor | string;

const DEFAULT_DURATION = 4000;
const VISIBLE = 3;

let queue: ToastRequest[] = [];
const timers = new Map<string, ReturnType<typeof setTimeout>>();
const listeners = new Set<() => void>();

function publish(next: ToastRequest[]) {
  queue = next;
  listeners.forEach(listener => listener());
}

export function subscribeToToasts(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function queuedToasts(): ToastRequest[] {
  return queue;
}

const queueSink: ToastSink = {
  show(request) {
    clearTimeout(timers.get(request.id));
    const others = queue.filter(item => item.id !== request.id);
    publish([...others, request].slice(-VISIBLE));
    const duration = request.duration ?? DEFAULT_DURATION;
    if (duration > 0 && request.kind !== 'loading') timers.set(request.id, setTimeout(() => queueSink.dismiss(request.id), duration));
  },
  dismiss(id) {
    clearTimeout(timers.get(id));
    timers.delete(id);
    publish(queue.filter(item => item.id !== id));
  },
};

let routed: ToastSink | null = null;
let sequence = 0;

export function setToastSink(next: ToastSink | null) {
  routed = next;
}

const sink = () => routed ?? queueSink;

const descriptor = (text: ToastText): MessageDescriptor => (typeof text === 'string' ? {message: text} : text);

function show(kind: ToastKind, text: ToastText, options: ToastOptions = {}): string {
  const id = options.id ?? `toast-${++sequence}`;
  sink().show({...options, id, kind, message: descriptor(text), shared: options.id === undefined});
  return id;
}

interface PromiseMessages<T> {
  loading: ToastText;
  success: ToastText | ((value: T) => ToastText);
  error: ToastText | ((error: unknown) => ToastText);
}

export const toast = Object.assign((text: ToastText, options?: ToastOptions) => show('neutral', text, options), {
  positive: (text: ToastText, options?: ToastOptions) => show('positive', text, options),
  danger: (text: ToastText, options?: ToastOptions) => show('danger', text, options),
  info: (text: ToastText, options?: ToastOptions) => show('info', text, options),
  loading: (text: ToastText, options?: ToastOptions) => show('loading', text, {duration: 0, ...options}),
  dismiss: (id: string) => sink().dismiss(id),
  promise<T>(promise: Promise<T>, messages: PromiseMessages<T>, options?: ToastOptions): Promise<T> {
    const id = show('loading', messages.loading, {...options, id: options?.id ?? `toast-${++sequence}`, duration: 0});
    promise.then(
      value => show('positive', typeof messages.success === 'function' ? messages.success(value) : messages.success, {...options, id}),
      error => show('danger', typeof messages.error === 'function' ? messages.error(error) : messages.error, {...options, id}),
    );
    return promise;
  },
});
