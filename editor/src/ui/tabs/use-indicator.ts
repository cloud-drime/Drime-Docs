import {CSSProperties, RefObject, useLayoutEffect, useState} from 'react';

export function useIndicator(rail: RefObject<HTMLElement>, activeKey: unknown): CSSProperties | null {
  const [style, setStyle] = useState<CSSProperties | null>(null);
  useLayoutEffect(() => {
    const element = rail.current;
    if (!element) return;
    const measure = () => {
      const active = element.querySelector<HTMLElement>('[data-active="true"]');
      if (!active) return setStyle(null);
      setStyle({width: active.offsetWidth, height: active.offsetHeight, transform: `translate(${active.offsetLeft}px, ${active.offsetTop}px)`});
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    element.querySelectorAll('[role="tab"], [role="radio"]').forEach(child => observer.observe(child));
    return () => observer.disconnect();
  }, [rail, activeKey]);
  return style;
}
