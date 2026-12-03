import {ComponentType, ReactNode} from 'react';
import clsx from 'clsx';
import {openDialog} from '../ui';
import {EngineProvider, EngineHandle} from '../engine/engine-context';

export function TabPanes<K extends string>({active, panes, className}: {active: K; panes: {key: K; content: ReactNode}[]; className?: string}) {
  return (
    <div className={clsx('grid', className)}>
      {panes.map(pane => (
        <TabPane key={pane.key} active={pane.key === active}>
          {pane.content}
        </TabPane>
      ))}
    </div>
  );
}

export function TabPane({active, children}: {active: boolean; children: ReactNode}) {
  return (
    <div role="tabpanel" aria-hidden={active ? undefined : true} className={clsx('col-start-1 row-start-1 min-w-0', !active && 'invisible')}>
      {children}
    </div>
  );
}

export async function openEngineDialog<P extends object, R = unknown>(
  engine: EngineHandle,
  Component: ComponentType<P>,
  props: P,
): Promise<R | undefined> {
  const Wrapped = (wrappedProps: P) => (
    <EngineProvider value={engine}>
      <Component {...wrappedProps} />
    </EngineProvider>
  );
  const result = await openDialog<P, R>(Wrapped, props);
  engine.focus();
  return result;
}
