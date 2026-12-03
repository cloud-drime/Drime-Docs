import {createContext, ReactNode, useContext} from 'react';
import {IconButton} from '../../ui';
import {message, MessageDescriptor, useTrans} from '../../i18n';
import {CloseIcon} from '@drime-docs/icons';

interface PanelScope {
  id: string;
  side: 'left' | 'right';
  close: () => void;
}

const PanelScopeContext = createContext<PanelScope | null>(null);

export const PanelScopeProvider = PanelScopeContext.Provider;

export function usePanelScope(): PanelScope | null {
  return useContext(PanelScopeContext);
}

interface PanelHeaderProps {
  icon?: ReactNode;
  title: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  onClose?: () => void;
  closeLabel?: MessageDescriptor;
}

export function PanelHeader({icon, title, meta, actions, onClose, closeLabel}: PanelHeaderProps) {
  const scope = usePanelScope();
  const {trans} = useTrans();
  const close = onClose ?? scope?.close;
  return (
    <header className="flex flex-shrink-0 items-center gap-10 border-b border-divider px-18 py-14 text-main">
      {icon && (
        <span aria-hidden className="flex flex-shrink-0">
          {icon}
        </span>
      )}
      <h2 className="min-w-0 flex-auto truncate text-base font-semibold">
        {title}
        {meta != null && <span className="ml-6 text-xs font-normal text-muted">{meta}</span>}
      </h2>
      <div className="flex flex-shrink-0 items-center gap-4">
        {actions}
        {close && (
          <IconButton size="sm" aria-label={trans(closeLabel ?? message('Close'))} onClick={close}>
            <CloseIcon />
          </IconButton>
        )}
      </div>
    </header>
  );
}
