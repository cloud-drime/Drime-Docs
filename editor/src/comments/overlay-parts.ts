import {type RefObject, useEffect, useLayoutEffect, useRef, useState} from 'react';
import clsx from 'clsx';
import {useEngine} from '../engine/engine-context';
import type {CommentFocus, DocComment} from './store';

export const FLOATING_SURFACE = 'border-divider bg-paper text-main shadow-xl';
export const FLOATING_CARD = clsx('rounded-2xl border', FLOATING_SURFACE);

const GAP = 8;
const EDGE = 8;

export function besideAnchor(hostEl: HTMLElement, right: number, left: number, top: number, width: number, height: number) {
  const area = hostEl.clientWidth;
  const room = hostEl.clientHeight;
  const after = right + GAP;
  const x = after + width <= area - EDGE ? after : Math.max(EDGE, left - GAP - width);
  return {left: x, top: Math.max(EDGE, Math.min(top, room - height - EDGE))};
}

export function useFollowedFocus(focus: CommentFocus): CommentFocus {
  const {store} = useEngine();
  const [current, setCurrent] = useState(focus);
  useLayoutEffect(() => setCurrent(focus), [focus]);
  useEffect(
    () =>
      store.subscribe('docs:review:comment-position', () => {
        const next = store.get('docs:review:comment-position')?.[0] as CommentFocus | undefined;
        if (next) setCurrent(previous => (previous.ids.length && next.ids.some(id => previous.ids.includes(id)) ? {...previous, x: next.x, y: next.y, leftX: next.leftX} : previous));
      }),
    [store],
  );
  return current;
}

export function threadsOf(comments: DocComment[], ids: string[]) {
  return ids.map(id => comments.find(comment => comment.id === id)).filter((comment): comment is DocComment => !!comment && !comment.unattached);
}

export function useObservedHeight(ref: RefObject<HTMLElement | null>, fallback: number) {
  const [height, setHeight] = useState(fallback);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setHeight(element.offsetHeight));
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return height;
}

export function useOutsidePress(active: boolean, inside: string, onPress: () => void) {
  const latest = useRef(onPress);
  latest.current = onPress;
  useEffect(() => {
    if (!active) return;
    const selector = `${inside}, .docs-mentions__suggestions, .docs-menu-panel`;
    const press = (event: PointerEvent) => {
      if ((event.target as Element | null)?.closest?.(selector)) return;
      latest.current();
    };
    document.addEventListener('pointerdown', press, true);
    return () => document.removeEventListener('pointerdown', press, true);
  }, [active, inside]);
}
