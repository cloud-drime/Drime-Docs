import {useSyncExternalStore} from 'react';
import clsx from 'clsx';
import {AnimatePresence, m} from 'framer-motion';
import {message, Trans, useTrans} from '../../i18n';
import {Spinner} from '../feedback/spinner';
import {CloseIcon} from '../icons/kit-icons';
import {queuedToasts, subscribeToToasts, toast, ToastKind} from './toast';

const DOT: Partial<Record<ToastKind, string>> = {
  positive: 'bg-positive',
  danger: 'bg-danger',
  info: 'bg-white/60',
};

export function Toaster() {
  const toasts = useSyncExternalStore(subscribeToToasts, queuedToasts, queuedToasts);
  const {trans} = useTrans();
  return (
    <div className="pointer-events-none fixed bottom-0 left-1/2 z-toast flex -translate-x-1/2 flex-col items-center gap-8 p-16">
      <AnimatePresence initial={false}>
        {toasts.map(item => (
          <m.div
            key={item.id}
            initial={{opacity: 0, y: 16, scale: 0.96}}
            animate={{opacity: 1, y: 0, scale: 1}}
            exit={{opacity: 0, y: 16, scale: 0.96, transition: {duration: 0.15}}}
            transition={{duration: 0.25, ease: [0.22, 1, 0.36, 1]}}
            role={item.kind === 'danger' ? 'alert' : 'status'}
            className="pointer-events-auto flex min-h-48 max-w-[min(560px,calc(100vw-32px))] items-center gap-12 rounded-2xl bg-toast py-8 pl-16 pr-8 text-sm text-white shadow-lg"
          >
            {item.kind === 'loading' ? (
              <Spinner size={16} tone="current" className="flex-shrink-0" />
            ) : (
              DOT[item.kind] && <span aria-hidden className={clsx('h-8 w-8 flex-shrink-0 rounded-full', DOT[item.kind])} />
            )}
            <span className="min-w-0 flex-auto py-6">
              <Trans {...item.message} />
            </span>
            {item.action && (
              <button
                type="button"
                className="flex-shrink-0 rounded-lg px-8 py-4 text-sm font-semibold text-white transition-colors hover:bg-white/10"
                onClick={() => {
                  item.action?.action();
                  toast.dismiss(item.id);
                }}
              >
                <Trans {...item.action.label} />
              </button>
            )}
            <button
              type="button"
              aria-label={trans(message('Close'))}
              className="flex h-30 w-30 flex-shrink-0 items-center justify-center rounded-lg text-white/50 transition-colors hover:bg-white/10 hover:text-white"
              onClick={() => toast.dismiss(item.id)}
            >
              <CloseIcon size="xs" />
            </button>
          </m.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
