import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {type MessageDescriptor, Trans, useLocale, useTrans} from '../../../i18n';
import {SearchField} from '../../../ui';
import {CheckIcon} from '@drime-docs/icons';
import type {MenuNode} from '../../../commands/command';
import {tidy} from '../../../commands/menu-layout';
import {MENU_ROW, ShortcutText} from '../../../shell/menus/menu-rows';
import {ContextPanel} from '../../../shell/menus/context-panel';
import {type EngineHandle, useEngine} from '../../../engine/engine-context';
import {buildContextRows, type Label, type MenuSnapshot, type Row, type RowAction} from './context-menu-model';
import {findSubmenu, isActionable, isKnownCommand, useRunAction} from './run-action';
import {useExtensionContextNodes, withExtensionNodes} from '../../../shell/editor-extensions';

function RowLabel({label}: {label: Label}) {
  return typeof label === 'string' ? <>{label}</> : <Trans {...label} />;
}

function ActionRow({row, onRun}: {row: Extract<Row, {type: 'item'}>; onRun: (action: RowAction) => void}) {
  return (
    <button
      type="button"
      role={row.checked === undefined ? 'menuitem' : 'menuitemcheckbox'}
      aria-checked={row.checked}
      disabled={row.disabled}
      data-context-row={row.key}
      className={MENU_ROW}
      onClick={() => onRun(row.action)}
    >
      <span data-row-icon className="flex h-20 w-20 flex-shrink-0 items-center justify-center">
        {row.icon}
      </span>
      <span className="min-w-0 flex-auto">
        <RowLabel label={row.label} />
      </span>
      {row.shortcut && <span className="flex-shrink-0 pl-24 text-xs text-muted [@media(pointer:coarse)]:hidden"><ShortcutText shortcut={row.shortcut} /></span>}
      {row.checked && <CheckIcon size="sm" className="flex-shrink-0" />}
    </button>
  );
}

function languageNames(locale: string): Intl.DisplayNames | null {
  try {
    return new Intl.DisplayNames([locale], {type: 'language'});
  } catch {
    return null;
  }
}

function languageName(display: Intl.DisplayNames | null, tag: string): string {
  try {
    return display?.of(tag) ?? tag;
  } catch {
    return tag;
  }
}

function LanguageList({engine, current, disabled, onPick}: {engine: EngineHandle; current: number | null; disabled: boolean; onPick: (id: number) => void}) {
  const [languages, setLanguages] = useState<{id: number; tag: string}[] | null>(null);
  const [query, setQuery] = useState('');
  const localeCode = useLocale();
  const {trans} = useTrans();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    void engine.client
      .host<{id: number; tag: string}[]>('contextSpellLanguages')
      .then(list => {
        if (!cancelled) setLanguages(list);
      })
      .catch(() => setLanguages([]));
    return () => {
      cancelled = true;
    };
  }, [engine]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const named = useMemo(() => {
    const display = languageNames(localeCode || 'en');
    return (languages ?? []).map(language => ({...language, name: languageName(display, language.tag)})).sort((a, b) => a.name.localeCompare(b.name));
  }, [languages, localeCode]);

  const needle = query.trim().toLowerCase();
  const visible = needle ? named.filter(language => language.name.toLowerCase().includes(needle) || language.tag.toLowerCase().includes(needle)) : named;

  return (
    <div className="w-[260px]" onKeyDown={event => event.stopPropagation()}>
      <div className="p-5">
        <SearchField value={query} onChange={setQuery} size="sm" inputRef={inputRef} placeholder={trans({message: 'Search'})} />
      </div>
      <div className="docs-scrollbar max-h-[285px] overflow-y-auto">
        {visible.map(language => (
          <button
            key={language.id}
            type="button"
            role="menuitemcheckbox"
            aria-checked={language.id === current}
            disabled={disabled}
            className={MENU_ROW}
            onClick={() => onPick(language.id)}
          >
            <span className="min-w-0 flex-auto truncate">{language.name}</span>
            {language.id === current && <CheckIcon size="sm" className="flex-shrink-0" />}
          </button>
        ))}
        {languages && !visible.length && (
          <div className="px-10 py-8 text-sm text-muted">
            <Trans message="No results" />
          </div>
        )}
      </div>
    </div>
  );
}

function toNodes(rows: Row[], engine: EngineHandle, onRun: (action: RowAction) => void): MenuNode[] {
  return rows.flatMap<MenuNode>(row => {
    switch (row.type) {
      case 'sep':
        return [{type: 'separator'}];
      case 'item':
        if (!isActionable(row.action) && !row.disabled) return [];
        return [{type: 'custom', id: row.key, render: () => <ActionRow row={row} onRun={onRun} />}];
      case 'languages':
        return [
          {
            type: 'submenu',
            id: row.key,
            label: row.label,
            useEnabled: () => !row.disabled,
            items: [
              {
                type: 'custom',
                id: `${row.key}-list`,
                render: () => <LanguageList engine={engine} current={row.current} disabled={row.disabled} onPick={id => onRun({action: 'setLanguage', payload: id})} />,
              },
            ],
          },
        ];
      case 'sub': {
        const items = tidy(toNodes(row.items, engine, onRun));
        if (!items.length) return [];
        return [{type: 'submenu', id: row.key, label: row.label as MessageDescriptor, icon: row.icon, useEnabled: () => !row.disabled, items}];
      }
      case 'node': {
        const node = findSubmenu(row.id);
        return node ? [node] : [];
      }
      case 'cmd':
        return isKnownCommand(row.id) ? [{type: 'command', id: row.id}] : [];
    }
  });
}

export function ContextMenuPanel({snapshot, onClose}: {snapshot: MenuSnapshot; onClose: () => void}) {
  const engine = useEngine();
  const runAction = useRunAction();

  const run = useCallback(
    (action: RowAction) => {
      onClose();
      runAction(action);
    },
    [onClose, runAction],
  );

  const [trackedChange, setTrackedChange] = useState<boolean | null>(null);
  useEffect(() => {
    let cancelled = false;
    engine.client.call<unknown[] | null>('asc_GetRevisionsChangesStack').then(
      stack => !cancelled && setTrackedChange(Array.isArray(stack) && stack.length > 0),
      () => !cancelled && setTrackedChange(false),
    );
    return () => {
      cancelled = true;
    };
  }, [engine, snapshot]);
  const ready = trackedChange !== null;
  const extensionNodes = useExtensionContextNodes();
  const nodes = useMemo(
    () => withExtensionNodes(tidy(toNodes(buildContextRows({...snapshot, trackedChange: !!trackedChange}), engine, run)), snapshot.menu === 'text' || snapshot.menu === 'table' ? extensionNodes : []),
    [snapshot, trackedChange, engine, run, extensionNodes],
  );

  return <ContextPanel x={snapshot.x} y={snapshot.y} nodes={nodes} ready={ready} onClose={onClose} />;
}
