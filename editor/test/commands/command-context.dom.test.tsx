import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {CommandProvider, useCommand, useCommandRunner} from '../../src/commands/command-context';
import type {OfficeCommand} from '../../src/commands/command';
import {EngineClient} from '../../src/engine/engine-client';
import {EngineStore} from '../../src/engine/engine-store';
import {EngineProvider, useEngineValue, type EngineHandle} from '../../src/engine/engine-context';
import type {DocsHost} from '../../src/host';

(globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;

const label = {message: 'Test'};

function command(id: string, extra: Partial<OfficeCommand> = {}) {
  const run = vi.fn();
  return {run, command: {id, label, run, ...extra} as OfficeCommand};
}

const useToggleState = () => ({enabled: useEngineValue('test:enabled', args => args[0] === true, false)});

let root: Root | null = null;

afterEach(() => {
  act(() => root?.unmount());
  root = null;
});

function mount(commands: OfficeCommand[], mode: 'edit' | 'view' = 'edit') {
  const store = new EngineStore();
  store.set('docs:mode', mode);
  const engine: EngineHandle = {
    client: new EngineClient('http://engine.test'),
    store,
    host: {} as DocsHost,
    fileId: 1,
    frame: () => null,
    focus() {},
    restoreFocus() {},
  };
  const seen: {runner?: ReturnType<typeof useCommandRunner>; controls: Record<string, ReturnType<typeof useCommand>>} = {controls: {}};
  function Runner() {
    seen.runner = useCommandRunner();
    return null;
  }
  function Control({id}: {id: string}) {
    seen.controls[id] = useCommand(id);
    return null;
  }
  const open = () => {};
  root = createRoot(document.createElement('div'));
  act(() =>
    root!.render(
      <EngineProvider value={engine}>
        <CommandProvider commands={commands} open={open}>
          <Runner />
          {[...new Set(commands.map(item => item.id))].map(id => (
            <Control key={id} id={id} />
          ))}
        </CommandProvider>
      </EngineProvider>,
    ),
  );
  return {
    run: (id: string, value?: unknown) => act(() => seen.runner!(id, value)),
    press: (id: string) => act(() => seen.controls[id].run()),
    enabled: (id: string) => seen.controls[id].enabled,
    set: (name: string, ...args: unknown[]) => act(() => store.set(name, ...args)),
  };
}

describe('command gate', () => {
  it('runs an enabled command from the runner and from its control', () => {
    const plain = command('plain');
    const editor = mount([plain.command]);
    editor.run('plain', 'value');
    editor.press('plain');
    expect(plain.run).toHaveBeenCalledTimes(2);
    expect(plain.run.mock.calls[0][1]).toBe('value');
  });

  it('refuses a disabled command on every path', () => {
    const toggle = command('toggle', {useCommandState: useToggleState});
    const editor = mount([toggle.command]);
    expect(editor.enabled('toggle')).toBe(false);
    editor.run('toggle');
    editor.press('toggle');
    expect(toggle.run).not.toHaveBeenCalled();
  });

  it('follows the command state as the engine changes it', () => {
    const toggle = command('toggle', {useCommandState: useToggleState});
    const editor = mount([toggle.command]);
    editor.set('test:enabled', true);
    expect(editor.enabled('toggle')).toBe(true);
    editor.run('toggle');
    expect(toggle.run).toHaveBeenCalledTimes(1);
    editor.set('test:enabled', false);
    editor.run('toggle');
    editor.press('toggle');
    expect(toggle.run).toHaveBeenCalledTimes(1);
  });

  it('refuses editing commands in view mode on every path', () => {
    const edit = command('edit', {edits: true});
    const read = command('read');
    const editor = mount([edit.command, read.command], 'view');
    editor.run('edit');
    editor.press('edit');
    editor.run('read');
    expect(edit.run).not.toHaveBeenCalled();
    expect(read.run).toHaveBeenCalledTimes(1);
    editor.set('docs:mode', 'edit');
    editor.run('edit');
    expect(edit.run).toHaveBeenCalledTimes(1);
  });

  it('refuses editing commands before the editor mode is known', () => {
    const edit = command('edit', {edits: true});
    const editor = mount([edit.command]);
    editor.set('docs:mode', undefined);
    editor.run('edit');
    expect(edit.run).not.toHaveBeenCalled();
  });

  it('keeps the control state and the gate in step', () => {
    const toggle = command('toggle', {edits: true, useCommandState: useToggleState});
    const editor = mount([toggle.command]);
    for (const [enabled, mode] of [
      [false, 'edit'],
      [true, 'edit'],
      [true, 'view'],
      [false, 'view'],
    ] as const) {
      editor.set('test:enabled', enabled);
      editor.set('docs:mode', mode);
      toggle.run.mockClear();
      editor.run('toggle');
      expect(toggle.run.mock.calls.length === 1).toBe(editor.enabled('toggle'));
    }
  });

  it('uses the state of the command that runs when two share an id', () => {
    const first = command('shared');
    const second = command('shared', {useCommandState: useToggleState});
    const editor = mount([first.command, second.command]);
    editor.run('shared');
    expect(first.run).not.toHaveBeenCalled();
    expect(second.run).not.toHaveBeenCalled();
    editor.set('test:enabled', true);
    editor.run('shared');
    expect(second.run).toHaveBeenCalledTimes(1);
  });

  it('ignores unknown commands', () => {
    const plain = command('plain');
    const editor = mount([plain.command]);
    expect(() => editor.run('missing')).not.toThrow();
    expect(plain.run).not.toHaveBeenCalled();
  });
});
