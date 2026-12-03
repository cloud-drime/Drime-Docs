import {ReactNode} from 'react';
import clsx from 'clsx';
import {m, Transition} from 'framer-motion';

export const SIDE_BUBBLE_TRANSITION: Transition = {duration: 0.25, ease: [0.22, 1, 0.36, 1]};

export function SideBubbleSlide({children, className}: {children: ReactNode; className?: string}) {
  return (
    <m.div
      className={clsx('-ml-8 h-full min-h-0 flex-shrink-0', className)}
      initial={{width: 0, overflow: 'hidden'}}
      animate={{width: 'auto', transitionEnd: {overflow: 'visible'}}}
      exit={{width: 0, overflow: 'hidden'}}
      transition={SIDE_BUBBLE_TRANSITION}
    >
      <div className="flex h-full min-h-0 pl-8">{children}</div>
    </m.div>
  );
}
