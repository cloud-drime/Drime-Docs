import React from 'react';
import {message} from '../../i18n';
import {
  AlignCenterIcon,
  AlignJustifyIcon,
  AlignLeftIcon,
  AlignRightIcon,
  BoldIcon,
  EraserIcon,
  IndentDecreaseIcon,
  IndentIncreaseIcon,
  ItalicIcon,
  RedoIcon,
  SearchIcon,
  StrikethroughIcon,
  UnderlineIcon,
  UndoIcon,
} from '@drime-docs/icons';
import {useEngineValue} from '../../engine/engine-context';
import type {OfficeCommand, ShortcutDef} from '../../commands/command';
import {MENU_SEARCH, openMenuSearch} from '../menu-search';
import {alignLocked, clearLocked, historyLocked, indentLocked, readHomeState, textLocked, useHomeState} from '../domains/home/home-state';

export const ALIGN = {right: 0, left: 1, center: 2, justify: 3} as const;

function toggle(
  id: string,
  label: ReturnType<typeof message>,
  callback: string,
  method: string,
  mixedKey: 'bold' | 'italic' | 'underline' | 'strikeout',
  extra: Partial<OfficeCommand>,
): OfficeCommand {
  return {
    id,
    label,
    edits: true,
    useCommandState: () => {
      const value = useEngineValue(callback, args => !!args[0], false);
      const mixed = useHomeState(state => state.mixed[mixedKey]);
      return {checked: mixed ? 'mixed' : value, enabled: !useHomeState(textLocked)};
    },
    run: ({engine, call}) => {
      const pressed = !readHomeState(engine).mixed[mixedKey] && !!engine.store.get(callback)?.[0];
      void call(method, !pressed);
    },
    ...extra,
  };
}

function align(id: string, label: ReturnType<typeof message>, value: number, Icon: React.ReactNode, key: string): OfficeCommand {
  const shortcut: ShortcutDef = {key, mod: true};
  return {
    id,
    label,
    icon: Icon,
    edits: true,
    upstream: 'Toolbar.onHorizontalAlign',
    shortcut,
    useCommandState: () => {
      const current = useEngineValue('asc_onPrAlign', args => args[0] as number | undefined, undefined);
      const rtl = useHomeState(state => state.rtl);
      const shown = rtl && value === ALIGN.left ? ALIGN.right : rtl && value === ALIGN.right ? ALIGN.left : value;
      return {checked: current === shown, enabled: !useHomeState(alignLocked)};
    },
    run: ({call}) => void call('put_PrAlign', value),
  };
}

export const TEXT_COMMANDS: OfficeCommand[] = [
  {
    id: 'undo',
    label: message('Undo'),
    icon: <UndoIcon size="sm" />,
    edits: true,
    shortcut: {key: 'Z', mod: true},
    upstream: 'Toolbar.onUndo',
    useCommandState: () => {
      const canUndo = useEngineValue('asc_onCanUndo', args => !!args[0], false);
      const locked = useHomeState(historyLocked);
      return {enabled: canUndo && !locked};
    },
    run: ({call}) => void call('Undo'),
  },
  {
    id: 'redo',
    label: message('Redo'),
    icon: <RedoIcon size="sm" />,
    edits: true,
    shortcut: {key: 'Y', mod: true},
    upstream: 'Toolbar.onRedo',
    useCommandState: () => {
      const canRedo = useEngineValue('asc_onCanRedo', args => !!args[0], false);
      const locked = useHomeState(historyLocked);
      return {enabled: canRedo && !locked};
    },
    run: ({call}) => void call('Redo'),
  },
  toggle('bold', message('Bold'), 'asc_onBold', 'put_TextPrBold', 'bold', {icon: <BoldIcon size="sm" />, shortcut: {key: 'B', mod: true}, upstream: 'Toolbar.onBold'}),
  toggle('italic', message('Italic'), 'asc_onItalic', 'put_TextPrItalic', 'italic', {icon: <ItalicIcon size="sm" />, shortcut: {key: 'I', mod: true}, upstream: 'Toolbar.onItalic'}),
  toggle('underline', message('Underline'), 'asc_onUnderline', 'put_TextPrUnderline', 'underline', {
    icon: <UnderlineIcon size="sm" />,
    shortcut: {key: 'U', mod: true},
    upstream: 'Toolbar.onUnderline',
  }),
  toggle('strikethrough', message('Strikethrough'), 'asc_onStrikeout', 'put_TextPrStrikeout', 'strikeout', {
    icon: <StrikethroughIcon size="sm" />,
    shortcut: {key: '5', mod: true},
    upstream: 'Toolbar.onStrikeout',
  }),
  align('align-left', message('Left'), ALIGN.left, <AlignLeftIcon size="sm" />, 'L'),
  align('align-center', message('Center'), ALIGN.center, <AlignCenterIcon size="sm" />, 'E'),
  align('align-right', message('Right'), ALIGN.right, <AlignRightIcon size="sm" />, 'R'),
  align('align-justify', message('Justified'), ALIGN.justify, <AlignJustifyIcon size="sm" />, 'J'),
  {
    id: 'indent-decrease',
    label: message('Decrease indent'),
    icon: <IndentDecreaseIcon size="sm" />,
    edits: true,
    shortcut: {key: 'M', mod: true, shift: true},
    upstream: 'Toolbar.onDecOffset',
    useCommandState: () => ({enabled: !useHomeState(indentLocked)}),
    run: ({call}) => void call('DecreaseIndent'),
  },
  {
    id: 'indent-increase',
    label: message('Increase indent'),
    icon: <IndentIncreaseIcon size="sm" />,
    edits: true,
    shortcut: {key: 'M', mod: true},
    upstream: 'Toolbar.onIncOffset',
    useCommandState: () => ({enabled: !useHomeState(indentLocked)}),
    run: ({call}) => void call('IncreaseIndent'),
  },
  {
    id: 'clear-formatting',
    label: message('Clear formatting'),
    icon: <EraserIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onClearStyleClick',
    useCommandState: () => ({enabled: !useHomeState(clearLocked)}),
    run: ({call}) => void call('ClearFormating'),
  },
  {
    id: MENU_SEARCH,
    label: message('Search the menus'),
    icon: <SearchIcon size="sm" />,
    shortcut: {key: '/', alt: true},
    run: () => openMenuSearch(),
  },
];
