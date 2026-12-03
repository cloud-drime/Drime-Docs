export const PROTOCOL = 'drime-docs/1';
const CALL_TIMEOUT_MS = 30000;

export interface EngineEventMessage {
  name: string;
  args: unknown[];
}

export interface WireObject {
  __c?: string;
  __h?: number;
  __new?: boolean;
  [field: string]: unknown;
}

export type EngineLifecycleMessage =
  | {type: 'loaded'}
  | {type: 'ready'}
  | {type: 'progress'}
  | {type: 'pointerdown'}
  | {type: 'focus-request'}
  | {type: 'reopen'}
  | {type: 'shortcut'; id: string}
  | {type: 'permissions'; license: number; rights: number; buildVersion: string; canEdit: boolean}
  | {type: 'error'; id: number; level: number; data: unknown}
  | {type: 'refused'; id: number | null; reason: string};

interface PendingCall {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  timer: number;
  method: string;
}

type EventHandler = (events: EngineEventMessage[]) => void;
type LifecycleHandler = (message: EngineLifecycleMessage) => void;

export class EngineClient {
  private seq = 1;
  private pending = new Map<number, PendingCall>();
  private eventHandlers = new Set<EventHandler>();
  private lifecycleHandlers = new Set<LifecycleHandler>();
  private target: Window | null = null;
  private listening = false;
  private queued: object[] = [];

  constructor(
    private readonly engineOrigin: string,
    private readonly onFrameMessageWindow: Window = window,
  ) {}

  attach(target: Window) {
    this.target = target;
  }

  connect() {
    this.onFrameMessageWindow.addEventListener('message', this.onMessage);
  }

  disconnect() {
    this.onFrameMessageWindow.removeEventListener('message', this.onMessage);
    this.pending.forEach(call => {
      window.clearTimeout(call.timer);
      call.reject(new Error('Engine disconnected'));
    });
    this.pending.clear();
    this.queued = [];
  }

  call<T = unknown>(method: string, ...args: unknown[]): Promise<T> {
    return this.send<T>(method, args);
  }

  host<T = unknown>(method: string, ...args: unknown[]): Promise<T> {
    return this.send<T>(method, args, 'host');
  }

  onEvents(handler: EventHandler) {
    this.eventHandlers.add(handler);
    return () => void this.eventHandlers.delete(handler);
  }

  onLifecycle(handler: LifecycleHandler) {
    this.lifecycleHandlers.add(handler);
    return () => void this.lifecycleHandlers.delete(handler);
  }

  private send<T>(method: string, args: unknown[], scope?: 'host'): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      if (!this.target) {
        reject(new Error(`Engine not attached (${method})`));
        return;
      }
      const id = this.seq++;
      const timer = window.setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Engine call timed out: ${method}`));
      }, CALL_TIMEOUT_MS);
      this.pending.set(id, {resolve: resolve as (value: unknown) => void, reject, timer, method});
      this.post({protocol: PROTOCOL, type: 'call', id, method, args, scope});
    });
  }

  private post(message: object) {
    if (!this.listening || !this.target) {
      this.queued.push(message);
      return;
    }
    this.target.postMessage(message, this.engineOrigin);
  }

  private flush() {
    const queued = this.queued;
    this.queued = [];
    queued.forEach(message => this.post(message));
  }

  private onMessage = (event: MessageEvent) => {
    if (event.origin !== this.engineOrigin || event.source !== this.target) return;
    const message = event.data;
    if (!message || message.protocol !== PROTOCOL) return;
    const opened = !this.listening;
    this.listening = true;
    if (opened && message.type !== 'loaded') this.flush();
    if (message.type === 'result') {
      const call = this.pending.get(message.id);
      if (!call) return;
      this.pending.delete(message.id);
      window.clearTimeout(call.timer);
      if (message.error) {
        call.reject(new Error(`${call.method}: ${message.error}`));
      } else {
        call.resolve(message.value);
      }
      return;
    }
    if (message.type === 'events') {
      this.eventHandlers.forEach(handler => handler(message.events));
      return;
    }
    this.lifecycleHandlers.forEach(handler => handler(message as EngineLifecycleMessage));
    if (message.type === 'loaded') this.flush();
  };
}
