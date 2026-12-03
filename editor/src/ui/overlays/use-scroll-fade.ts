import {type RefCallback, useCallback, useRef} from 'react';

function watch(element: HTMLElement) {
  const update = () => {
    const overflow = element.scrollHeight - element.clientHeight;
    const scrollable = overflow > 1;
    element.toggleAttribute('data-scrollable', scrollable);
    element.toggleAttribute('data-fade-top', scrollable && element.scrollTop > 1);
    element.toggleAttribute('data-fade-bottom', scrollable && overflow - element.scrollTop > 1);
  };
  update();
  element.addEventListener('scroll', update, {passive: true});
  const resize = new ResizeObserver(update);
  resize.observe(element);
  const mutation = new MutationObserver(update);
  mutation.observe(element, {childList: true, subtree: true});
  return () => {
    element.removeEventListener('scroll', update);
    resize.disconnect();
    mutation.disconnect();
  };
}

export function useScrollFade<T extends HTMLElement>(): RefCallback<T> {
  const stop = useRef<() => void>();
  return useCallback((element: T | null) => {
    stop.current?.();
    stop.current = element ? watch(element) : undefined;
  }, []);
}

export function scrollRowIntoView(row: HTMLElement) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  row.scrollIntoView({block: 'nearest', behavior: reduced ? 'auto' : 'smooth'});
}
