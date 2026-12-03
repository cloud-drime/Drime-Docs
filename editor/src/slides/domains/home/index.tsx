import {
  AlignCenterIcon,
  AlignJustifyIcon,
  AlignLeftIcon,
  AlignRightIcon,
  BoldIcon,
  BulletListIcon,
  CopyFormatIcon,
  CopyIcon,
  DeleteIcon,
  EraserIcon,
  HighlighterIcon,
  IndentDecreaseIcon,
  IndentIncreaseIcon,
  ItalicIcon,
  LineSpacingIcon,
  NumberedListIcon,
  PasteIcon,
  RedoIcon,
  ScissorsIcon,
  SelectAllIcon,
  StrikethroughIcon,
  TextColorIcon,
  UnderlineIcon,
  UndoIcon,
} from '@drime-docs/icons';
import {message, type MessageDescriptor, Trans} from '../../../i18n';
import {cmd, type CommandContext, type MenuNode, type OfficeCommand, sep, type ShortcutDef} from '../../../commands/command';
import {historyCommand} from '../../../commands/history';
import {useEngine, useEngineValue} from '../../../engine/engine-context';
import {FontNameField, FontSizeField} from '../../../shell/fonts/font-fields';
import {ToolDropdown, ToolMenu, TOOL_ICON} from '../../../shell/toolbar/toolbar-kit';
import {ColorBar} from '../../../shell/color/color-swatch';
import {deferred} from '../../../shell/deferred';
import {OptionRow} from '../../../shell/menus/option-row';
import type {SlidesDomain} from '../domain';
import {useEditing, useTextSelected} from '../slide-state';

const ColorPicker = deferred(() => import('../../../shell/color/color-picker').then(module => module.ColorPicker), () => <div className="h-[266px] w-[264px]" />);

interface WireColor {
  R?: number;
  G?: number;
  B?: number;
  Auto?: boolean;
}

const ALIGN = {left: 1, center: 2, right: 0, justify: 3} as const;
const LINE_AUTO = 1;
const BULLETS = {type: 0, subtype: 1};
const NUMBERS = {type: 1, subtype: 4};
const NO_LIST = -1;
const LINE_SPACINGS = [1, 1.15, 1.5, 2];

const hexOf = (color: WireColor) => [color.R, color.G, color.B].map(value => (value ?? 0).toString(16).padStart(2, '0')).join('').toUpperCase();

function useTextEnabled() {
  const selected = useTextSelected();
  const editing = useEditing();
  return selected && editing;
}

function toggle(id: string, label: MessageDescriptor, callback: string, method: string, icon: JSX.Element, shortcut: ShortcutDef, upstream: string): OfficeCommand {
  return {
    id,
    label,
    icon,
    shortcut,
    upstream,
    edits: true,
    useCommandState: () => ({checked: useEngineValue(callback, args => !!args[0], false), enabled: useTextEnabled()}),
    run: ({engine, call}) => void call(method, !engine.store.get(callback)?.[0]),
  };
}

function align(id: keyof typeof ALIGN, label: MessageDescriptor, icon: JSX.Element, key: string): OfficeCommand {
  return {
    id: `home.align-${id}`,
    label,
    icon,
    shortcut: {key, mod: true},
    upstream: 'Toolbar.onMenuHorizontalAlignSelect',
    edits: true,
    useCommandState: () => ({checked: useEngineValue('asc_onPrAlign', args => args[0] === ALIGN[id], false), enabled: useTextEnabled()}),
    run: ({call}) => void call('put_PrAlign', ALIGN[id]),
  };
}

interface ListState {
  ListType?: number;
  ListSubType?: number;
}

const listOf = (context: CommandContext) => (context.engine.store.get('asc_onListType')?.[0] as ListState | undefined) ?? {};
const isList = (state: ListState, kind: typeof BULLETS) => state.ListType === kind.type && state.ListSubType !== undefined && state.ListSubType !== NO_LIST;

function list(id: string, label: MessageDescriptor, icon: JSX.Element, kind: typeof BULLETS, upstream: string): OfficeCommand {
  return {
    id,
    label,
    icon,
    upstream,
    edits: true,
    useCommandState: () => ({checked: useEngineValue('asc_onListType', args => isList((args[0] as ListState | undefined) ?? {}, kind), false), enabled: useTextEnabled()}),
    run: context => void context.call('put_ListType', kind.type, isList(listOf(context), kind) ? NO_LIST : kind.subtype),
  };
}

function clipboard(id: string, label: MessageDescriptor, icon: JSX.Element, method: string, shortcut: ShortcutDef, edits: boolean): OfficeCommand {
  return {
    id,
    label,
    icon,
    shortcut,
    edits,
    upstream: 'DocumentHolder.onCutCopyPaste',
    useCommandState: () => ({enabled: useEngineValue('asc_onCanCopyCut', args => !!args[0], false) || method === 'Paste'}),
    run: ({call}) => void call(method),
  };
}

const COMMANDS: OfficeCommand[] = [
  historyCommand('home.undo', message('Undo'), 'asc_onCanUndo', 'Undo', <UndoIcon size="sm" />, {key: 'Z', mod: true}, 'Toolbar.onUndo'),
  historyCommand('home.redo', message('Redo'), 'asc_onCanRedo', 'Redo', <RedoIcon size="sm" />, {key: 'Y', mod: true}, 'Toolbar.onRedo'),
  clipboard('home.cut', message('Cut'), <ScissorsIcon size="sm" />, 'Cut', {key: 'X', mod: true}, true),
  clipboard('home.copy', message('Copy'), <CopyIcon size="sm" />, 'Copy', {key: 'C', mod: true}, false),
  clipboard('home.paste', message('Paste'), <PasteIcon size="sm" />, 'Paste', {key: 'V', mod: true}, true),
  {
    id: 'home.delete',
    label: message('Delete'),
    icon: <DeleteIcon size="sm" />,
    edits: true,
    upstream: 'DocumentHolder.onDelete',
    run: ({call}) => void call('asc_Remove'),
  },
  {
    id: 'home.select-all',
    label: message('Select all'),
    icon: <SelectAllIcon size="sm" />,
    shortcut: {key: 'A', mod: true},
    upstream: 'DocumentHolder.onSelectAll',
    run: ({call}) => void call('asc_EditSelectAll'),
  },
  {
    id: 'home.paint-format',
    label: message('Paint format'),
    icon: <CopyFormatIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onCopyStyleToggle',
    useCommandState: () => ({checked: useEngineValue('asc_onPaintFormatChanged', args => !!args[0], false)}),
    run: ({engine, call}) => void call('SetPaintFormat', engine.store.get('asc_onPaintFormatChanged')?.[0] ? 0 : 1),
  },
  toggle('home.bold', message('Bold'), 'asc_onBold', 'put_TextPrBold', <BoldIcon size="sm" />, {key: 'B', mod: true}, 'Toolbar.onBold'),
  toggle('home.italic', message('Italic'), 'asc_onItalic', 'put_TextPrItalic', <ItalicIcon size="sm" />, {key: 'I', mod: true}, 'Toolbar.onItalic'),
  toggle('home.underline', message('Underline'), 'asc_onUnderline', 'put_TextPrUnderline', <UnderlineIcon size="sm" />, {key: 'U', mod: true}, 'Toolbar.onUnderline'),
  toggle('home.strikethrough', message('Strikethrough'), 'asc_onStrikeout', 'put_TextPrStrikeout', <StrikethroughIcon size="sm" />, {key: '5', alt: true, shift: true}, 'Toolbar.onStrikeout'),
  align('left', message('Align left'), <AlignLeftIcon size="sm" />, 'L'),
  align('center', message('Center'), <AlignCenterIcon size="sm" />, 'E'),
  align('right', message('Align right'), <AlignRightIcon size="sm" />, 'R'),
  align('justify', message('Justify'), <AlignJustifyIcon size="sm" />, 'J'),
  list('home.bullets', message('Bulleted list'), <BulletListIcon size="sm" />, BULLETS, 'Toolbar.onMarkerStyleSelect'),
  list('home.numbering', message('Numbered list'), <NumberedListIcon size="sm" />, NUMBERS, 'Toolbar.onNumberStyleSelect'),
  {
    id: 'home.indent-decrease',
    label: message('Decrease indent'),
    icon: <IndentDecreaseIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onDecOffset',
    useCommandState: () => {
      const text = useTextEnabled();
      const can = useEngineValue('asc_canDecreaseIndent', args => !!args[0], true);
      return {enabled: text && can};
    },
    run: ({call}) => void call('DecreaseIndent'),
  },
  {
    id: 'home.indent-increase',
    label: message('Increase indent'),
    icon: <IndentIncreaseIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onIncOffset',
    useCommandState: () => {
      const text = useTextEnabled();
      const can = useEngineValue('asc_canIncreaseIndent', args => !!args[0], true);
      return {enabled: text && can};
    },
    run: ({call}) => void call('IncreaseIndent'),
  },
  {
    id: 'home.line-spacing',
    label: message('Line spacing'),
    icon: <LineSpacingIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onLineSpaceToggle',
    useCommandState: () => ({enabled: useTextEnabled()}),
    run: ({call}, value: number) => void call('put_PrLineSpacing', LINE_AUTO, value ?? 1),
  },
  {
    id: 'home.clear-formatting',
    label: message('Clear formatting'),
    icon: <EraserIcon size="sm" />,
    shortcut: {key: '\\', mod: true},
    edits: true,
    upstream: 'Toolbar.onClearStyleClick',
    useCommandState: () => ({enabled: useTextEnabled()}),
    run: ({call}) => void call('ClearFormating'),
  },
];

function FontControl() {
  const engine = useEngine();
  const name = useEngineValue('asc_onFontFamily', args => String((args[0] as {Name?: string} | undefined)?.Name ?? ''), '');
  const bold = useEngineValue('asc_onBold', args => !!args[0], false);
  const italic = useEngineValue('asc_onItalic', args => !!args[0], false);
  return (
    <FontNameField
      name={name}
      bold={bold}
      italic={italic}
      disabled={!useTextEnabled()}
      onPick={(font, style) => {
        void engine.client.call('put_TextPrFontName', font);
        if (style?.bold !== undefined && style.bold !== bold) void engine.client.call('put_TextPrBold', style.bold);
        if (style?.italic !== undefined && style.italic !== italic) void engine.client.call('put_TextPrItalic', style.italic);
      }}
    />
  );
}

function FontSizeControl() {
  const engine = useEngine();
  const size = useEngineValue('asc_onFontSize', args => (typeof args[0] === 'number' ? args[0] : null), null);
  return (
    <FontSizeField
      size={size}
      disabled={!useTextEnabled()}
      onSize={value => void engine.client.call('put_TextPrFontSize', value)}
      onStep={direction => void engine.client.call(direction > 0 ? 'FontSizeIn' : 'FontSizeOut')}
    />
  );
}

function ColorControl({name, label, glyph, value, empty, onPick}: {name: string; label: MessageDescriptor; glyph: JSX.Element; value: string | null; empty: MessageDescriptor; onPick: (hex: string | null) => void}) {
  return (
    <ToolDropdown
      label={<Trans {...label} />}
      name={name}
      disabled={!useTextEnabled()}
      triggerClassName="flex-col !gap-[2px]"
      caret={false}
      trigger={
        <>
          {glyph}
          <ColorBar color={value ? `#${value}` : null} />
        </>
      }
    >
      {close => (
        <ColorPicker
          value={value ? `#${value}` : null}
          empty={[{kind: 'none', label: <Trans {...empty} />, active: value === null, onPick: () => onPick(null)}]}
          onChange={onPick}
          onDone={close}
        />
      )}
    </ToolDropdown>
  );
}

function TextColorControl() {
  const engine = useEngine();
  const color = useEngineValue('asc_onTextColor', args => {
    const value = args[0] as WireColor | undefined;
    return value && !value.Auto ? hexOf(value) : null;
  }, null);
  return (
    <ColorControl
      name="text-color"
      label={message('Text color')}
      glyph={<TextColorIcon size="sm" />}
      value={color}
      empty={message('Automatic')}
      onPick={hex => void engine.client.host('slideTextColor', (hex ?? '#000000').replace('#', ''))}
    />
  );
}

function HighlightControl() {
  const engine = useEngine();
  const color = useEngineValue('asc_onTextHighLight', args => {
    const value = args[0] as WireColor | -1 | undefined;
    return value && value !== -1 && typeof value === 'object' ? hexOf(value) : null;
  }, null);
  return (
    <ColorControl
      name="highlight"
      label={message('Highlight color')}
      glyph={<HighlighterIcon size="sm" />}
      value={color}
      empty={message('None')}
      onPick={hex => void engine.client.host('slideHighlight', hex ? hex.replace('#', '') : null)}
    />
  );
}

const ALIGN_MENU: MenuNode[] = [cmd('home.align-left'), cmd('home.align-center'), cmd('home.align-right'), cmd('home.align-justify')];

function AlignControl() {
  const value = useEngineValue('asc_onPrAlign', args => args[0] as number | undefined, undefined);
  const icon = value === ALIGN.center ? <AlignCenterIcon size="sm" /> : value === ALIGN.right ? <AlignRightIcon size="sm" /> : value === ALIGN.justify ? <AlignJustifyIcon size="sm" /> : <AlignLeftIcon size="sm" />;
  return <ToolMenu label={<Trans message="Align" />} name="align" disabled={!useTextEnabled()} trigger={icon} nodes={ALIGN_MENU} width={220} />;
}

function LineSpacingControl() {
  const engine = useEngine();
  return (
    <ToolDropdown label={<Trans message="Line spacing" />} name="line-spacing" disabled={!useTextEnabled()} caret={false} triggerClassName={TOOL_ICON} trigger={<LineSpacingIcon size="sm" />} width={180}>
      {close =>
        LINE_SPACINGS.map(value => (
          <OptionRow
            key={value}
            label={value === 1 ? <Trans message="Single" /> : value === 2 ? <Trans message="Double" /> : value}
            onSelect={() => {
              close();
              void engine.client.call('put_PrLineSpacing', LINE_AUTO, value);
            }}
          />
        ))
      }
    </ToolDropdown>
  );
}

const TEXT_SUBMENU: MenuNode = {
  type: 'submenu',
  id: 'format.text',
  label: message('Text'),
  icon: <BoldIcon size="sm" />,
  items: [cmd('home.bold'), cmd('home.italic'), cmd('home.underline'), cmd('home.strikethrough')],
};

const ALIGN_SUBMENU: MenuNode = {type: 'submenu', id: 'format.align', label: message('Align and indent'), icon: <AlignLeftIcon size="sm" />, items: [...ALIGN_MENU, cmd('home.indent-increase'), cmd('home.indent-decrease')]};

const SPACING_SUBMENU: MenuNode = {
  type: 'submenu',
  id: 'format.line-spacing',
  label: message('Line spacing'),
  icon: <LineSpacingIcon size="sm" />,
  items: [message('Single'), message('1.15'), message('1.5'), message('Double')].map((label, index) => cmd('home.line-spacing', {value: LINE_SPACINGS[index], label, icon: false})),
};

const LISTS_SUBMENU: MenuNode = {type: 'submenu', id: 'format.lists', label: message('Bullets and numbering'), icon: <BulletListIcon size="sm" />, items: [cmd('home.bullets'), cmd('home.numbering')]};

export const homeDomain: SlidesDomain = {
  commands: COMMANDS,
  subscriptions: [
    {name: 'asc_onPaintFormatChanged', coalesce: true},
    {name: 'asc_canIncreaseIndent', coalesce: true},
    {name: 'asc_canDecreaseIndent', coalesce: true},
  ],
  tools: {
    'home.font': FontControl,
    'home.font-size': FontSizeControl,
    'home.text-color': TextColorControl,
    'home.highlight': HighlightControl,
    'home.align': AlignControl,
    'home.line-spacing': LineSpacingControl,
  },
  menus: {
    edit: [cmd('home.undo'), cmd('home.redo'), cmd('home.cut'), cmd('home.copy'), cmd('home.paste'), cmd('home.select-all'), cmd('home.delete')],
    format: [TEXT_SUBMENU, ALIGN_SUBMENU, SPACING_SUBMENU, LISTS_SUBMENU, cmd('home.clear-formatting')],
    canvas: [cmd('home.cut'), cmd('home.copy'), cmd('home.paste'), cmd('home.delete')],
    thumbnail: [cmd('home.cut'), cmd('home.copy'), cmd('home.paste'), sep],
  },
  preload: () => ColorPicker.preload(),
};
