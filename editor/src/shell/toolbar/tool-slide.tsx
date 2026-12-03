import {type ReactNode, useRef} from 'react';
import clsx from 'clsx';
import {AnimatePresence, m, useReducedMotion, type Variants} from 'framer-motion';
import {SIDE_BUBBLE_TRANSITION} from '../../ui';

const FADE = {duration: 0.15, ease: 'easeOut'} as const;
const STILL = {duration: 0};

export const TOOL_SLIDE: Variants = {
  hidden: (animate: boolean) => ({width: 0, opacity: 0, transition: animate ? {...SIDE_BUBBLE_TRANSITION, opacity: FADE} : STILL}),
  shown: (animate: boolean) => ({width: 'auto', opacity: 1, transition: animate ? {...SIDE_BUBBLE_TRANSITION, opacity: FADE} : STILL}),
};

const SETTLE_MS = 400;

export function useModeTransition(mode: unknown): boolean {
  const reduced = useReducedMotion();
  const last = useRef(mode);
  const changedAt = useRef(-Infinity);
  if (last.current !== mode) {
    last.current = mode;
    changedAt.current = performance.now();
  }
  return !reduced && performance.now() - changedAt.current < SETTLE_MS;
}

export function ToolSlide({show, className, children}: {show: boolean; className?: string; children: ReactNode}) {
  const animate = useModeTransition(show);
  return (
    <AnimatePresence initial={false} custom={animate}>
      {show && (
        <m.div key="slide" custom={animate} variants={TOOL_SLIDE} initial="hidden" animate="shown" exit="hidden" className={clsx('flex flex-shrink-0 overflow-hidden', className)}>
          {children}
        </m.div>
      )}
    </AnimatePresence>
  );
}
