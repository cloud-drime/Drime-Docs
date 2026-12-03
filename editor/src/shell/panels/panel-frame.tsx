import {ReactNode} from 'react';
import {FIELD_FILL, FIELD_FILL_HOVER} from '../../ui';
import {PanelHeader, usePanelScope} from './panel-header';
import {useEngine} from '../../engine/engine-context';

export function PanelFrame({
  title,
  icon,
  actions,
  onClose,
  children,
  footer,
  sections,
}: {
  title: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  onClose?: () => void;
  children: ReactNode;
  footer?: ReactNode;
  sections?: boolean;
}) {
  const scope = usePanelScope();
  const engine = useEngine();
  const close = () => {
    if (onClose) onClose();
    else scope?.close();
    engine.focus();
  };
  return (
    <section className="flex h-full min-h-0 w-full min-w-0 flex-auto flex-col text-main">
      <PanelHeader icon={icon} title={title} actions={actions} onClose={close} />
      {sections ? (
        <div className="docs-scrollbar min-h-0 flex-auto overflow-y-auto">
          <div className="flex flex-col gap-16 divide-y divide-divider p-16 [&>*+*]:pt-16">{children}</div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-auto flex-col">{children}</div>
      )}
      {footer && <div className="flex flex-shrink-0 flex-col gap-8 border-t border-divider p-16">{footer}</div>}
    </section>
  );
}

export function PanelSection({title, children}: {title?: ReactNode; children: ReactNode}) {
  return (
    <section className="flex flex-col gap-10">
      {title && <h3 className="text-[13px] font-semibold text-main">{title}</h3>}
      {children}
    </section>
  );
}

export const PANEL_MENU_TRIGGER = `!h-42 w-full !justify-between !gap-8 !rounded-xl !pl-8 !pr-12 text-sm ${FIELD_FILL} ${FIELD_FILL_HOVER}`;

export function PanelActionRow({icon, children, disabled, onClick}: {icon: ReactNode; children: ReactNode; disabled?: boolean; onClick: () => void}) {
  return (
    <button
      type="button"
      disabled={disabled}
      className="docs-press -mx-6 flex h-40 items-center gap-10 rounded-xl px-6 text-left text-sm text-main outline-none hover:bg-hover focus-visible:bg-hover disabled:pointer-events-none disabled:opacity-40"
      onClick={onClick}
    >
      <span className="flex h-28 w-28 flex-shrink-0 items-center justify-center">{icon}</span>
      <span className="min-w-0 flex-auto truncate">{children}</span>
    </button>
  );
}

export function PanelEmpty({children}: {children: ReactNode}) {
  return <div className="flex min-h-0 flex-auto items-center justify-center px-24 py-32 text-center text-sm text-muted">{children}</div>;
}
