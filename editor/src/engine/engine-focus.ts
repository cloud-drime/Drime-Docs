const OVERLAY = '[role="dialog"],[role="alertdialog"],[role="menu"],[role="listbox"],[aria-modal="true"],.z-popover,.z-modal';
const MODAL = '.z-modal,[aria-modal="true"]';
const NOT_TEXT = new Set(['button', 'checkbox', 'radio', 'submit', 'reset', 'image', 'file', 'color', 'range']);
const TEXT_ROLES = new Set(['textbox', 'combobox', 'searchbox', 'spinbutton', 'slider']);
const RETRY_MS = 120;
const RETRY_FOR_MS = 1500;

function holdsTextEntry(element: Element | null): boolean {
  if (!(element instanceof HTMLElement)) return false;
  if (element.isContentEditable) return true;
  if (element.tagName === 'TEXTAREA' || element.tagName === 'SELECT') return true;
  if (element.tagName === 'INPUT') return !NOT_TEXT.has((element as HTMLInputElement).type);
  return TEXT_ROLES.has(element.getAttribute('role') ?? '');
}

function shown(element: Element): boolean {
  if (element.getAttribute('aria-hidden') === 'true') return false;
  const box = element.getBoundingClientRect();
  if (box.width <= 0 || box.height <= 0) return false;
  if (box.bottom <= 0 || box.right <= 0 || box.top >= window.innerHeight || box.left >= window.innerWidth) return false;
  return getComputedStyle(element).visibility !== 'hidden';
}

const anyShown = (selector: string) => Array.from(document.querySelectorAll(selector)).some(shown);

function overlayOpen(): boolean {
  return anyShown(OVERLAY);
}

const keeps = (element: Element | null) => !!element?.closest?.('[data-engine-focus="keep"]');
const releases = (element: Element | null) => !keeps(element) && !!element?.closest?.('[data-engine-focus="release"]');

type FocusReason = 'pointer' | 'close' | 'lost' | 'engine';

export interface FocusGuard {
  focus: () => void;
  request: (reason?: FocusReason) => void;
  dispose: () => void;
}

export function createFocusGuard({
  frame,
  isReady,
  focus,
}: {
  frame: () => HTMLIFrameElement | null;
  isReady: () => boolean;
  focus: () => void;
}): FocusGuard {
  let keyboard = false;
  let pointerInKeep = false;
  let engineLost = false;
  let pending: FocusReason | null = null;
  let timer = 0;
  let frames = 0;

  const cancel = () => {
    window.clearTimeout(timer);
    cancelAnimationFrame(frames);
    timer = 0;
    frames = 0;
    pending = null;
  };

  const give = () => {
    cancel();
    engineLost = false;
    focus();
  };

  const released = (reason: FocusReason, active: Element | null) => {
    if (holdsTextEntry(active) || keeps(active)) return false;
    if (reason === 'pointer' && pointerInKeep) return false;
    const somewhere = !!active && active !== document.body;
    if (reason === 'lost' && somewhere) return false;
    return !(keyboard && reason !== 'close' && somewhere);
  };

  const wantedFor = (reason: FocusReason, active: Element | null, iframe: HTMLIFrameElement) => {
    if (reason === 'engine') return active !== iframe && (!active || active === document.body || releases(active));
    return active === iframe ? reason === 'close' && engineLost : released(reason, active);
  };

  const check = (reason: FocusReason, deadline: number) => {
    const active = document.activeElement;
    const iframe = frame();
    const wanted = isReady() && document.hasFocus() && !!iframe && wantedFor(reason, active, iframe);
    if (!wanted) return cancel();
    if (!overlayOpen()) return give();
    if (Date.now() < deadline) timer = window.setTimeout(() => check(reason, deadline), RETRY_MS);
    else if (reason === 'engine') give();
    else cancel();
  };

  const request = (asked: FocusReason = 'close') => {
    const reason = pending === 'close' ? 'close' : asked;
    cancel();
    pending = reason;
    const deadline = Date.now() + RETRY_FOR_MS;
    frames = requestAnimationFrame(() => {
      frames = requestAnimationFrame(() => {
        frames = 0;
        check(reason, deadline);
      });
    });
  };

  let soon = 0;
  const focusSoon = () => {
    window.clearTimeout(soon);
    soon = window.setTimeout(() => {
      soon = 0;
      if (document.activeElement?.getAttribute('role') === 'slider') return;
      if (anyShown(MODAL)) request('close');
      else give();
    });
  };

  const isFrame = (target: EventTarget | null) => target !== null && target === frame();

  const onPointerDown = (event: PointerEvent) => {
    if (isFrame(event.target)) {
      engineLost = false;
      if (keeps(document.activeElement)) give();
      return;
    }
    keyboard = false;
    pointerInKeep = keeps(event.target as Element | null);
  };
  const onPointerUp = (event: PointerEvent) => {
    if (!isFrame(event.target)) request('pointer');
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      keyboard = false;
      request('close');
      return;
    }
    if (event.key === 'Tab' || event.key.startsWith('Arrow') || event.key === 'Enter' || event.key === ' ') keyboard = true;
  };
  const onFocusOut = (event: FocusEvent) => {
    if (isFrame(event.target)) engineLost = true;
    if (event.relatedTarget === null) request('lost');
  };

  document.addEventListener('pointerdown', onPointerDown, true);
  document.addEventListener('pointerup', onPointerUp, true);
  document.addEventListener('keydown', onKeyDown, true);
  document.addEventListener('focusout', onFocusOut, true);

  return {
    focus: focusSoon,
    request,
    dispose: () => {
      cancel();
      window.clearTimeout(soon);
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('pointerup', onPointerUp, true);
      document.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('focusout', onFocusOut, true);
    },
  };
}
