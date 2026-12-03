import {useEffect} from 'react';
import {
  AlignCenterIcon,
  AlignJustifyIcon,
  AlignLeftIcon,
  AlignRightIcon,
  AlphabetIcon,
  BoldIcon,
  CalendarIcon,
  ChartIcon,
  CopyIcon,
  CurrencyIcon,
  DataBarsIcon,
  EraserIcon,
  EraserToolIcon,
  FontSizeIcon,
  FunctionIcon,
  HashtagIcon,
  IconSetsIcon,
  IndentDecreaseIcon,
  IndentIncreaseIcon,
  MergeCellsIcon,
  PercentIcon,
  PlusIcon,
  RotateLineIcon,
  SettingsIcon,
  SplitCellsIcon,
  SubscriptIcon,
  SuperscriptIcon,
  TextHorizontalIcon,
  TextRotateDownIcon,
  TextRotateUpIcon,
  ThemeIcon,
  TopBottomIcon,
  VerticalAlignBottomIcon,
  VerticalAlignMiddleIcon,
  VerticalAlignTopIcon,
  WarningIcon,
  WrapTextIcon,
} from '@drime-docs/icons';
import {message, type MessageDescriptor} from '../../../i18n';
import {cmd, type CommandContext, type MenuNode, type OfficeCommand, sep, type ShortcutDef} from '../../../commands/command';
import {useCommandRunner} from '../../../commands/command-context';
import {useEngine} from '../../../engine/engine-context';
import {deferred, lazyComponent, lazyModule} from '../../../shell/deferred';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {OptionRow} from '../../../shell/menus/option-row';
import type {SheetsDomain} from '../domain';
import {ColorPicker} from '../lazy-color-picker';
import {AlignControl, BorderPanel, BordersControl, MergeControl, mergeCells, VerticalAlignControl, WrapControl} from './cell-tools';
import {AVERAGE_RULES, BLANK_RULES, CF, DATE_RULES, DUPLICATE_RULES, OPERATORS, TEXT_RULES} from './conditional/model';
import type {RulePreset} from './conditional/rule-editor';
import {
  AlternatingColorsIcon,
  CellStylesIcon,
  ConditionalFormatIcon,
  DecimalDecreaseIcon,
  DecimalIncreaseIcon,
  NumberFormatIcon,
  StackVerticalIcon,
  TiltDownIcon,
  TiltUpIcon,
  WrapClipIcon,
  WrapOverflowIcon,
} from './icons';
import {CurrencyControl, NumberFormatControl, NumberFormatRows, numberFormatDialog, openNumberFormatDialog} from './number-tools';
import {type CellFormat, MERGE, useCanFormatCells, useCanFormatText, useCellFormat} from './state';
import {FillColorControl, FontControl, FontSizeControl, PaintFormatControl, TextColorControl} from './text-tools';

const conditional = lazyModule(() => import('./conditional/rules-manager'));
const rotationDialog = lazyModule(() => import('./rotation-dialog'));
const galleries = () => import('./conditional/galleries');
const styles = () => import('./styles');

const box = (className: string) => () => <div className={className} />;

const DataBarGallery = deferred(() => galleries().then(module => module.DataBarGallery), box('h-[128px] w-[230px]'));
const ColorScaleGallery = deferred(() => galleries().then(module => module.ColorScaleGallery), box('h-[128px] w-[170px]'));
const IconSetGallery = deferred(() => galleries().then(module => module.IconSetGallery), box('h-[200px] w-[240px]'));
const CellStyleGallery = deferred(() => styles().then(module => module.CellStyleGallery), box('w-[452px]'));
const TableStylePanel = lazyComponent(() => styles().then(module => module.TableStylePanel));

function current(context: CommandContext): CellFormat | null {
  return (context.engine.store.get('cell:format')?.[0] as CellFormat) ?? null;
}

function cellCommand(
  id: string,
  label: MessageDescriptor,
  icon: JSX.Element | undefined,
  run: OfficeCommand['run'],
  extra?: {checked?: (format: CellFormat) => boolean; shortcut?: ShortcutDef; upstream?: string; text?: boolean},
): OfficeCommand {
  return {
    id,
    label,
    icon,
    shortcut: extra?.shortcut,
    upstream: extra?.upstream,
    edits: true,
    useCommandState: () => {
      const cells = useCanFormatCells();
      const text = useCanFormatText();
      const checked = useCellFormat(format => (extra?.checked ? extra.checked(format) : undefined), undefined);
      return {enabled: extra?.text ? text : cells, checked};
    },
    run,
  };
}

const host = (context: CommandContext, name: string, ...args: unknown[]) => void context.engine.client.host(name, ...args);

function alignCommand(id: string, label: MessageDescriptor, icon: JSX.Element, align: CellFormat['align'], key: string): OfficeCommand {
  return cellCommand(id, label, icon, context => host(context, 'cellAlign', current(context)?.align === align ? null : align), {
    checked: format => format.align === align,
    shortcut: {key, mod: true, shift: true},
    upstream: 'Toolbar.onHorizontalAlign',
  });
}

function valignCommand(id: string, label: MessageDescriptor, icon: JSX.Element, valign: CellFormat['valign']): OfficeCommand {
  return cellCommand(id, label, icon, context => host(context, 'cellVerticalAlign', current(context)?.valign === valign ? 'bottom' : valign), {
    checked: format => format.valign === valign,
    upstream: 'Toolbar.onVerticalAlign',
  });
}

function rotateCommand(id: string, label: MessageDescriptor, icon: JSX.Element, angle: number): OfficeCommand {
  return cellCommand(id, label, icon, context => host(context, 'cellAngle', angle), {
    checked: format => format.angle === angle,
    upstream: 'Toolbar.onTextOrientationMenu',
  });
}

function mergeCommand(id: string, label: MessageDescriptor, icon: JSX.Element, how: number): OfficeCommand {
  return {
    ...cellCommand(id, label, icon, context => void mergeCells(context.engine, how), {upstream: 'Toolbar.onMergeCellsMenu'}),
    useCommandState: () => {
      const cells = useCanFormatCells();
      const merge = useCellFormat(format => format.merge, MERGE.disabled);
      const enabled = cells && merge !== MERGE.disabled && (how !== MERGE.none || merge === MERGE.merge);
      return {enabled};
    },
  };
}

const COMMANDS: OfficeCommand[] = [
  cellCommand('format.currency', message('Currency'), <CurrencyIcon size="sm" />, context => void context.call('asc_setCellStyle', 'Currency'), {upstream: 'Toolbar.onNumberFormat'}),
  cellCommand('format.percent', message('Percent'), <PercentIcon size="sm" />, context => void context.call('asc_setCellStyle', 'Percent'), {upstream: 'Toolbar.onNumberFormat'}),
  cellCommand('format.decimal-decrease', message('Decrease decimal places'), <DecimalDecreaseIcon size="sm" />, context => void context.call('asc_decreaseCellDigitNumbers'), {upstream: 'Toolbar.onDecrement'}),
  cellCommand('format.decimal-increase', message('Increase decimal places'), <DecimalIncreaseIcon size="sm" />, context => void context.call('asc_increaseCellDigitNumbers'), {upstream: 'Toolbar.onIncrement'}),
  cellCommand('format.number-dialog', message('Custom number format'), <NumberFormatIcon size="sm" />, context => void openNumberFormatDialog(context.engine), {
    shortcut: {key: '1', mod: true},
    upstream: 'Toolbar.onCustomNumberFormat',
  }),
  alignCommand('format.align-left', message('Left'), <AlignLeftIcon size="sm" />, 'left', 'L'),
  alignCommand('format.align-center', message('Center'), <AlignCenterIcon size="sm" />, 'center', 'E'),
  alignCommand('format.align-right', message('Right'), <AlignRightIcon size="sm" />, 'right', 'R'),
  alignCommand('format.align-justify', message('Justify'), <AlignJustifyIcon size="sm" />, 'justify', 'J'),
  valignCommand('format.valign-top', message('Top'), <VerticalAlignTopIcon size="sm" />, 'top'),
  valignCommand('format.valign-middle', message('Middle'), <VerticalAlignMiddleIcon size="sm" />, 'middle'),
  valignCommand('format.valign-bottom', message('Bottom'), <VerticalAlignBottomIcon size="sm" />, 'bottom'),
  cellCommand('format.indent-increase', message('Increase indent'), <IndentIncreaseIcon size="sm" />, context => host(context, 'cellIndent', Math.min(250, (current(context)?.indent ?? 0) + 1)), {
    upstream: 'CellSettings.onIndentChange',
  }),
  cellCommand('format.indent-decrease', message('Decrease indent'), <IndentDecreaseIcon size="sm" />, context => host(context, 'cellIndent', Math.max(0, (current(context)?.indent ?? 0) - 1)), {
    upstream: 'CellSettings.onIndentChange',
  }),
  cellCommand('format.wrap-overflow', message('Overflow'), <WrapOverflowIcon size="sm" />, context => host(context, 'cellWrapping', 'overflow'), {
    checked: format => !format.wrap && !format.shrink,
    upstream: 'Toolbar.onWrap',
  }),
  cellCommand('format.wrap-wrap', message('Wrap'), <WrapTextIcon size="sm" />, context => host(context, 'cellWrapping', 'wrap'), {checked: format => format.wrap, upstream: 'Toolbar.onWrap'}),
  cellCommand('format.wrap-clip', message('Shrink to fit'), <WrapClipIcon size="sm" />, context => host(context, 'cellWrapping', 'clip'), {
    checked: format => format.shrink && !format.wrap,
    upstream: 'CellSettings.onShrinkChange',
  }),
  rotateCommand('format.rotate-none', message('None'), <TextHorizontalIcon size="sm" />, 0),
  rotateCommand('format.rotate-tilt-up', message('Tilt up'), <TiltUpIcon size="sm" />, 45),
  rotateCommand('format.rotate-tilt-down', message('Tilt down'), <TiltDownIcon size="sm" />, -45),
  rotateCommand('format.rotate-vertical', message('Stack vertically'), <StackVerticalIcon size="sm" />, 255),
  rotateCommand('format.rotate-up', message('Rotate up'), <TextRotateUpIcon size="sm" />, 90),
  rotateCommand('format.rotate-down', message('Rotate down'), <TextRotateDownIcon size="sm" />, -90),
  cellCommand('format.rotate-custom', message('Custom angle'), <RotateLineIcon size="sm" />, context => void openRotation(context), {upstream: 'CellSettings.onAngleChange'}),
  mergeCommand('format.merge-center', message('Merge and center'), <MergeCellsIcon size="sm" />, MERGE.center),
  mergeCommand('format.merge-across', message('Merge across'), <MergeCellsIcon size="sm" />, MERGE.across),
  mergeCommand('format.merge-cells', message('Merge cells'), <MergeCellsIcon size="sm" />, MERGE.merge),
  mergeCommand('format.unmerge', message('Unmerge'), <SplitCellsIcon size="sm" />, MERGE.none),
  cellCommand('format.superscript', message('Superscript'), <SuperscriptIcon size="sm" />, context => void context.call('asc_setCellSuperscript', !current(context)?.superscript), {
    checked: format => format.superscript,
    text: true,
    upstream: 'Toolbar.onSubscriptMenu',
  }),
  cellCommand('format.subscript', message('Subscript'), <SubscriptIcon size="sm" />, context => void context.call('asc_setCellSubscript', !current(context)?.subscript), {
    checked: format => format.subscript,
    text: true,
    upstream: 'Toolbar.onSubscriptMenu',
  }),
  cellCommand('format.clear', message('Clear formatting'), <EraserIcon size="sm" />, context => host(context, 'cellClear', 'Format'), {
    shortcut: {key: '\\', mod: true},
    upstream: 'Toolbar.onClearStyleMenu',
  }),
  cellCommand('format.cf-new', message('New rule'), undefined, async (context, preset?: RulePreset) => void (await conditional()).addRule(context.engine, preset), {
    upstream: 'Toolbar.onCondFormatMenu',
  }),
  cellCommand('format.cf-clear', message('Clear rules'), undefined, (context, scope = 'selection') => host(context, 'cellCfClear', scope), {upstream: 'Toolbar.onCondFormatMenu'}),
  cellCommand('format.cf-manage', message('Manage rules'), <SettingsIcon size="sm" />, async context => void openEngineDialog(context.engine, (await conditional()).RulesManagerDialog, {}), {
    upstream: 'Toolbar.onCondFormatMenu',
  }),
  cellCommand('format.alternating', message('Alternating colors'), <AlternatingColorsIcon size="sm" />, context => context.open('panel:table-style'), {upstream: 'Toolbar.onTableTplMenuOpen'}),
];

async function openRotation(context: CommandContext) {
  const {RotationDialog} = await rotationDialog();
  const angle = await openEngineDialog<{angle: number}, number>(context.engine, RotationDialog, {angle: current(context)?.angle ?? 0});
  if (angle !== undefined) await context.engine.client.host('cellAngle', angle);
}

const custom = (id: string, render: (close: () => void) => JSX.Element): MenuNode => ({type: 'custom', id, render});

function submenu(id: string, label: MessageDescriptor, icon: JSX.Element | undefined, items: MenuNode[]): MenuNode {
  return {type: 'submenu', id, label, icon, items, edits: true};
}

const ruleItems = <V,>(preset: (value: V) => RulePreset, list: {value: V; label: MessageDescriptor}[]): MenuNode[] =>
  list.map(item => cmd('format.cf-new', {value: preset(item.value), label: item.label}));

const FONT_SIZES = [6, 7, 8, 9, 10, 11, 12, 14, 18, 24, 36];

function FontSizeRows({close}: {close: () => void}) {
  const engine = useEngine();
  const size = useCellFormat(format => format.fontSize, null);
  const enabled = useCanFormatText();
  return (
    <>
      {FONT_SIZES.map(value => (
        <OptionRow
          key={value}
          label={String(value)}
          checked={size === value}
          disabled={!enabled}
          dataValue={String(value)}
          onSelect={() => {
            close();
            void engine.client.host('cellFontSize', value);
          }}
        />
      ))}
    </>
  );
}

const CONDITIONAL: MenuNode = submenu('format.conditional', message('Conditional formatting'), <ConditionalFormatIcon size="sm" />, [
  submenu('format.cf-value', message('Cell value'), <HashtagIcon size="sm" />, ruleItems(value => ({category: 'value', subtype: value}), OPERATORS)),
  submenu('format.cf-top', message('Top or bottom'), <TopBottomIcon size="sm" />, [
    cmd('format.cf-new', {value: {category: 'top', subtype: 0, percent: false}, label: message('Top 10 items')}),
    cmd('format.cf-new', {value: {category: 'top', subtype: 0, percent: true}, label: message('Top 10%')}),
    cmd('format.cf-new', {value: {category: 'top', subtype: 1, percent: false}, label: message('Bottom 10 items')}),
    cmd('format.cf-new', {value: {category: 'top', subtype: 1, percent: true}, label: message('Bottom 10%')}),
  ]),
  submenu('format.cf-average', message('Average'), <ChartIcon size="sm" />, ruleItems(value => ({category: 'average', subtype: value}), AVERAGE_RULES)),
  submenu('format.cf-text', message('Text'), <AlphabetIcon size="sm" />, ruleItems(value => ({category: 'text', subtype: value}), TEXT_RULES)),
  submenu('format.cf-date', message('Date'), <CalendarIcon size="sm" />, ruleItems(value => ({category: 'date', subtype: value}), DATE_RULES)),
  submenu('format.cf-blank', message('Blanks or errors'), <WarningIcon size="sm" />, ruleItems(value => ({category: 'blank', subtype: value}), BLANK_RULES)),
  submenu('format.cf-duplicate', message('Duplicates or unique'), <CopyIcon size="sm" />, ruleItems(value => ({category: 'duplicate', subtype: value === CF.uniqueValues ? CF.uniqueValues : CF.duplicateValues}), DUPLICATE_RULES)),
  sep,
  submenu('format.cf-bars', message('Data bars'), <DataBarsIcon size="sm" />, [custom('format.cf-bars-gallery', close => <DataBarGallery close={close} />)]),
  submenu('format.cf-scales', message('Color scales'), <ThemeIcon size="sm" />, [custom('format.cf-scales-gallery', close => <ColorScaleGallery close={close} />)]),
  submenu('format.cf-icons', message('Icon sets'), <IconSetsIcon size="sm" />, [custom('format.cf-icons-gallery', close => <IconSetGallery close={close} />)]),
  sep,
  cmd('format.cf-new', {value: {category: 'formula'}, label: message('Formula'), icon: <FunctionIcon size="sm" />}),
  cmd('format.cf-new', {icon: <PlusIcon size="sm" />}),
  submenu('format.cf-clear-menu', message('Clear rules'), <EraserToolIcon size="sm" />, [
    cmd('format.cf-clear', {value: 'selection', label: message('From selected cells')}),
    cmd('format.cf-clear', {value: 'worksheet', label: message('From entire sheet')}),
    cmd('format.cf-clear', {value: 'table', label: message('From this table')}),
    cmd('format.cf-clear', {value: 'pivot', label: message('From this pivot table')}),
  ]),
  cmd('format.cf-manage'),
]);

const FORMAT_MENU: MenuNode[] = [
  submenu('format.number', message('Number'), <NumberFormatIcon size="sm" />, [custom('format.number-rows', close => <NumberFormatRows close={close} />)]),
  submenu('format.text', message('Text'), <BoldIcon size="sm" />, [cmd('home.bold'), cmd('home.italic'), cmd('home.underline'), cmd('home.strikethrough'), sep, cmd('format.superscript'), cmd('format.subscript')]),
  submenu('format.alignment', message('Alignment'), <AlignLeftIcon size="sm" />, [
    cmd('format.align-left'),
    cmd('format.align-center'),
    cmd('format.align-right'),
    cmd('format.align-justify'),
    sep,
    cmd('format.valign-top'),
    cmd('format.valign-middle'),
    cmd('format.valign-bottom'),
    sep,
    cmd('format.indent-increase'),
    cmd('format.indent-decrease'),
  ]),
  submenu('format.wrapping', message('Wrapping'), <WrapTextIcon size="sm" />, [cmd('format.wrap-overflow'), cmd('format.wrap-wrap'), sep, cmd('format.wrap-clip')]),
  submenu('format.rotation', message('Rotation'), <RotateLineIcon size="sm" />, [
    cmd('format.rotate-none'),
    cmd('format.rotate-tilt-up'),
    cmd('format.rotate-tilt-down'),
    cmd('format.rotate-vertical'),
    cmd('format.rotate-up'),
    cmd('format.rotate-down'),
    sep,
    cmd('format.rotate-custom'),
  ]),
  submenu('format.font-size', message('Font size'), <FontSizeIcon size="sm" />, [custom('format.font-size-rows', close => <FontSizeRows close={close} />)]),
  submenu('format.merge', message('Merge cells'), <MergeCellsIcon size="sm" />, [cmd('format.merge-center'), cmd('format.merge-across'), cmd('format.merge-cells'), cmd('format.unmerge')]),
  CONDITIONAL,
  cmd('format.alternating'),
  submenu('format.cell-styles', message('Cell styles'), <CellStylesIcon size="sm" />, [custom('format.cell-styles-gallery', close => <CellStyleGallery close={close} />)]),
  cmd('format.clear'),
];

function FormatRuntime() {
  const engine = useEngine();
  const run = useCommandRunner();

  useEffect(
    () =>
      engine.client.onLifecycle(event => {
        if (event.type === 'shortcut' && event.id === 'format.number-dialog') run('format.number-dialog');
      }),
    [engine, run],
  );

  return null;
}

export const formatDomain: SheetsDomain = {
  commands: COMMANDS,
  runtime: FormatRuntime,
  subscriptions: [{name: 'asc_onSendThemeColors', coalesce: true}],
  menus: {format: FORMAT_MENU},
  tools: {
    'home.paint-format': PaintFormatControl,
    'format.number-format': NumberFormatControl,
    'format.currency': CurrencyControl,
    'home.font': FontControl,
    'home.font-size': FontSizeControl,
    'home.text-color': TextColorControl,
    'home.fill-color': FillColorControl,
    'format.merge': MergeControl,
    'format.borders': BordersControl,
    'format.align': AlignControl,
    'format.valign': VerticalAlignControl,
    'format.wrap': WrapControl,
  },
  panels: {'table-style': TableStylePanel},
  preload: () => [conditional, rotationDialog, numberFormatDialog, ColorPicker, BorderPanel, DataBarGallery, ColorScaleGallery, IconSetGallery, CellStyleGallery, TableStylePanel].forEach(part => part.preload()),
};
