import {BoldIcon, ItalicIcon, RedoIcon, StrikethroughIcon, UnderlineIcon, UndoIcon} from '@drime-docs/icons';
import {message, type MessageDescriptor} from '../../../i18n';
import {cmd, type OfficeCommand, type ShortcutDef} from '../../../commands/command';
import {historyCommand} from '../../../commands/history';
import type {SheetsDomain} from '../domain';
import {type CellXfs, useCanEditCells, useCellInfo} from '../cell-state';

type FontFlag = 'FontBold' | 'FontItalic' | 'FontUnderline' | 'FontStrikeout';

function fontToggle(id: string, label: MessageDescriptor, flag: FontFlag, method: string, icon: JSX.Element, shortcut: ShortcutDef, upstream: string): OfficeCommand {
  return {
    id,
    label,
    icon,
    shortcut,
    upstream,
    edits: true,
    useCommandState: () => ({checked: useCellInfo(info => !!info.Xfs?.[flag], false), enabled: useCanEditCells()}),
    run: ({engine, call}) => {
      const info = engine.store.get('asc_onSelectionChanged')?.[0] as {Xfs?: CellXfs} | undefined;
      void call(method, !info?.Xfs?.[flag]);
    },
  };
}

const COMMANDS: OfficeCommand[] = [
  historyCommand('home.undo', message('Undo'), 'asc_onCanUndoChanged', 'asc_Undo', <UndoIcon size="sm" />, {key: 'Z', mod: true}, 'Toolbar.onUndo'),
  historyCommand('home.redo', message('Redo'), 'asc_onCanRedoChanged', 'asc_Redo', <RedoIcon size="sm" />, {key: 'Y', mod: true}, 'Toolbar.onRedo'),
  fontToggle('home.bold', message('Bold'), 'FontBold', 'asc_setCellBold', <BoldIcon size="sm" />, {key: 'B', mod: true}, 'Toolbar.onBold'),
  fontToggle('home.italic', message('Italic'), 'FontItalic', 'asc_setCellItalic', <ItalicIcon size="sm" />, {key: 'I', mod: true}, 'Toolbar.onItalic'),
  fontToggle('home.underline', message('Underline'), 'FontUnderline', 'asc_setCellUnderline', <UnderlineIcon size="sm" />, {key: 'U', mod: true}, 'Toolbar.onUnderline'),
  fontToggle('home.strikethrough', message('Strikethrough'), 'FontStrikeout', 'asc_setCellStrikeout', <StrikethroughIcon size="sm" />, {key: '5', mod: true}, 'Toolbar.onStrikeout'),
];

export const homeDomain: SheetsDomain = {
  commands: COMMANDS,
  subscriptions: [
    {name: 'asc_onCanUndoChanged', coalesce: true},
    {name: 'asc_onCanRedoChanged', coalesce: true},
    {name: 'asc_onSelectionChanged', coalesce: true},
    {name: 'asc_onEditCell', coalesce: true},
  ],
  menus: {
    edit: [cmd('home.undo'), cmd('home.redo')],
  },
};
