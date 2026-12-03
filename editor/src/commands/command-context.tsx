import {createContext, ReactNode, useContext, useLayoutEffect, useMemo} from 'react';
import {useEngine, useEngineCall, useEngineValue} from '../engine/engine-context';
import type {CommandContext, CommandState, OfficeCommand} from './command';

export type EditorMode = 'edit' | 'review' | 'view';

interface CommandRuntime {
  commands: Map<string, OfficeCommand>;
  context: CommandContext;
  enabled: Map<string, boolean>;
}

const Runtime = createContext<CommandRuntime | null>(null);

export function CommandProvider({
  commands,
  open,
  children,
}: {
  commands: OfficeCommand[];
  open: (surface: string) => void;
  children: ReactNode;
}) {
  const engine = useEngine();
  const call = useEngineCall();
  const value = useMemo(
    () => ({
      commands: new Map(commands.map(command => [command.id, command])),
      context: {engine, call, open},
      enabled: new Map<string, boolean>(),
    }),
    [commands, engine, call, open],
  );
  return (
    <Runtime.Provider value={value}>
      {[...value.commands.values()].map(command =>
        command.useCommandState ? <CommandGate key={command.id} id={command.id} useCommandState={command.useCommandState} enabled={value.enabled} /> : null,
      )}
      {children}
    </Runtime.Provider>
  );
}

function CommandGate({id, useCommandState, enabled}: {id: string; useCommandState: () => CommandState; enabled: Map<string, boolean>}) {
  const value = useCommandState().enabled ?? true;
  useLayoutEffect(() => {
    enabled.set(id, value);
  }, [enabled, id, value]);
  return null;
}

function useRuntime() {
  const runtime = useContext(Runtime);
  if (!runtime) throw new Error('useCommand outside a CommandProvider');
  return runtime;
}

const NO_STATE = (): CommandState => ({});

export function useEditorMode(): EditorMode {
  return useEngineValue('docs:mode', args => args[0] as EditorMode, 'view');
}

function commandAllowed({context, enabled}: CommandRuntime, command: OfficeCommand) {
  const mode = (context.engine.store.get('docs:mode')?.[0] as EditorMode | undefined) ?? 'view';
  if (command.edits && mode === 'view') return false;
  return command.useCommandState ? enabled.get(command.id) === true : true;
}

export function useCommand(id: string) {
  const runtime = useRuntime();
  const command = runtime.commands.get(id);
  if (!command) throw new Error(`Unknown command ${id}`);
  const state = (command.useCommandState ?? NO_STATE)();
  const mode = useEditorMode();
  const enabled = (state.enabled ?? true) && !(command.edits && mode === 'view');
  return {
    command,
    enabled,
    checked: state.checked,
    label: state.label ?? command.label,
    icon: state.icon ?? command.icon,
    run: (value?: unknown) => {
      runAllowed(runtime, command, value);
    },
  };
}

export function useCommandRunner() {
  const runtime = useRuntime();
  return useMemo(
    () => (id: string, value?: unknown) => {
      const command = runtime.commands.get(id);
      if (command) runAllowed(runtime, command, value);
    },
    [runtime],
  );
}

function runAllowed(runtime: CommandRuntime, command: OfficeCommand, value: unknown) {
  if (commandAllowed(runtime, command)) runCommand(command, runtime.context, value);
}

function runCommand(command: OfficeCommand, context: CommandContext, value: unknown) {
  const restore = () => context.engine.restoreFocus();
  let result: unknown;
  try {
    result = command.run(context, value);
  } catch (error) {
    restore();
    throw error;
  }
  Promise.resolve(result).then(restore, error => {
    restore();
    console.error(`Command ${command.id} failed`, error);
  });
}
