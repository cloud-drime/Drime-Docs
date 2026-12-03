import {useCallback, useEffect, useState} from 'react';
import {useCommandRunner} from '../../../commands/command-context';
import {useEngine} from '../../../engine/engine-context';
import {lazyComponent} from '../../../shell/deferred';
import {useContextMenuDismiss} from '../../../shell/menus/context-menu-dismiss';
import type {MenuSnapshot} from './context-menu-model';
import {isKnownCommand} from './run-action';
import {SHELL_KEYS, SHORTCUT_FALLBACK, SHORTCUT_MAP} from './shortcuts';

export const ContextMenuPanel = lazyComponent(() => import('./context-menu-panel').then(module => module.ContextMenuPanel));

function isTextTarget(target: EventTarget | null) {
  const element = target as HTMLElement | null;
  return !!element?.closest?.('input, textarea, select, [contenteditable="true"], [role="dialog"]');
}

export function ContextMenuHost() {
  const engine = useEngine();
  const runCommand = useCommandRunner();
  const [snapshot, setSnapshot] = useState<MenuSnapshot | null>(null);

  const close = useCallback(() => {
    setSnapshot(previous => {
      if (previous) engine.focus();
      return null;
    });
  }, [engine]);

  useEffect(
    () =>
      engine.store.subscribe('docs:context-menu', () => {
        setSnapshot((engine.store.get('docs:context-menu')?.[0] as MenuSnapshot | null) ?? null);
      }),
    [engine],
  );

  useEffect(
    () =>
      engine.store.subscribe('docs:spell-variants', () => {
        const update = engine.store.get('docs:spell-variants')?.[0] as {variants: string[]; lang: number | null} | undefined;
        if (!update) return;
        setSnapshot(previous => (previous?.spell ? {...previous, spell: {...previous.spell, variants: update.variants, lang: update.lang}} : previous));
      }),
    [engine],
  );

  useContextMenuDismiss(engine, !!snapshot, close);

  const handleShortcut = useCallback(
    (id: string) => {
      if (id.startsWith('view.')) return;
      const command = SHORTCUT_MAP[id] ?? id;
      if (isKnownCommand(command)) {
        runCommand(command);
      } else if (SHORTCUT_FALLBACK[id]) {
        void engine.client.host('contextAction', SHORTCUT_FALLBACK[id]).catch(error => console.error(error));
      }
    },
    [engine, runCommand],
  );

  useEffect(
    () =>
      engine.client.onLifecycle(message => {
        if (message.type === 'shortcut') handleShortcut(message.id);
      }),
    [engine, handleShortcut],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTextTarget(event.target) || document.querySelector('[role="dialog"]')) return;
      const mod = event.ctrlKey || event.metaKey;
      const match = SHELL_KEYS.find(
        entry => entry.key.toLowerCase() === event.key.toLowerCase() && !!entry.mod === mod && !!entry.shift === event.shiftKey && !!entry.alt === event.altKey,
      );
      if (!match) return;
      event.preventDefault();
      handleShortcut(match.id);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleShortcut]);

  return snapshot ? <ContextMenuPanel key={`${snapshot.x}:${snapshot.y}:${snapshot.menu}`} snapshot={snapshot} onClose={close} /> : null;
}
