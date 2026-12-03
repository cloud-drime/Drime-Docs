import {message, MessageDescriptor, Trans} from '../../../i18n';
import {cmd, MenuNode, sep} from '../../../commands/command';
import {
  BulletListIcon,
  CopyFormatIcon,
  CutIcon,
  DropCapIcon,
  EraserIcon,
  ListIcon,
  MultilevelListIcon,
  NumberedListIcon,
  ParagraphSettingsIcon,
  PasteSpecialIcon,
  ScrollListIcon,
  TextAlignIcon,
  TextFormatIcon,
  TitleCaseIcon,
} from '@drime-docs/icons';
import {useEngine, useEngineCall, useEngineValue} from '../../../engine/engine-context';
import {OptionRow} from '../../../shell/menus/option-row';
import {paragraphStyleNodes} from './paragraph-styles';
import {listMenuNodes} from './list-controls';
import {lineSpaceLocked, pasteLocked, useHomeState} from './home-state';

const LINE_SPACINGS: [number, MessageDescriptor][] = [
  [1, message('Single')],
  [1.15, message('1.15')],
  [1.5, message('1.5')],
  [2, message('Double')],
];
const LINE_AUTO = 1;

interface SpacingLine {
  Line?: number | null;
  LineRule?: number | null;
}

function LineSpacingRows({close}: {close: () => void}) {
  const call = useEngineCall();
  const current = useEngineValue(
    'asc_onParaSpacingLine',
    args => {
      const spacing = args[0] as SpacingLine | undefined;
      return spacing && spacing.Line !== null && spacing.LineRule === LINE_AUTO ? (spacing.Line as number) : -1;
    },
    -1,
  );
  const locked = useHomeState(lineSpaceLocked);
  return (
    <div>
      {LINE_SPACINGS.map(([value, label]) => (
        <OptionRow
          key={value}
          label={<Trans {...label} />}
          dataValue={String(value)}
          disabled={locked}
          checked={Math.abs(current - value) < 0.0001}
          onSelect={() => {
            close();
            void call('put_PrLineSpacing', LINE_AUTO, value);
          }}
        />
      ))}
    </div>
  );
}

export const lineSpacingNodes = (): MenuNode[] => [
  {type: 'custom', id: 'home-line-spacing-rows', render: close => <LineSpacingRows close={close} />},
  sep,
  cmd('home.space-before', {icon: false}),
  cmd('home.space-after', {icon: false}),
  sep,
  cmd('home.line-spacing-options'),
  sep,
  cmd('home.keep-next'),
  cmd('home.keep-lines'),
  cmd('home.widow-control'),
];

export const CHANGE_CASE_NODES: MenuNode[] = [cmd('home.case-sentence'), cmd('home.case-lower'), cmd('home.case-upper'), cmd('home.case-capitalize'), cmd('home.case-toggle')];

const PASTE_LABELS: Record<string, MessageDescriptor> = {
  paste: message('Paste'),
  sourceformatting: message('Keep source formatting'),
  keepTextOnly: message('Keep text only'),
  insertAsNestedTable: message('Nest table'),
  overwriteCells: message('Overwrite cells'),
  sourceFormattingEmbedding: message('Keep source formatting and embed workbook'),
  destinationFormattingEmbedding: message('Use destination theme and embed workbook'),
  sourceFormattingLink: message('Keep source formatting and link data'),
  destinationFormattingLink: message('Use destination theme and link data'),
  picture: message('Picture'),
  uniteList: message('Continue list'),
  doNotUniteList: message('New list'),
};

interface PasteOptions {
  last: number | null;
  options: {value: number; key: string}[];
}

const NO_PASTE: PasteOptions = {last: null, options: []};

function usePasteOptions() {
  return useEngineValue('docs:home:paste', args => (args[0] as PasteOptions | null) ?? NO_PASTE, NO_PASTE);
}

function PasteSpecialRows({close}: {close: () => void}) {
  const {last, options} = usePasteOptions();
  const engine = useEngine();
  return (
    <div>
      {options.map(option => {
        const label = PASTE_LABELS[option.key];
        return (
          <OptionRow
            key={option.value}
            label={label ? <Trans {...label} /> : option.key}
            checked={last === option.value}
            onSelect={() => {
              close();
              void engine.client.call('asc_SpecialPaste', option.value);
            }}
          />
        );
      })}
    </div>
  );
}

function useLinesEnabled() {
  return !useHomeState(lineSpaceLocked);
}

export const HOME_EDIT_MENU: MenuNode[] = [
  cmd('undo'),
  cmd('redo'),
  sep,
  cmd('home.cut', {icon: <CutIcon size="sm" />}),
  cmd('home.copy'),
  cmd('home.paste'),
  {
    type: 'submenu',
    id: 'home.paste-special',
    label: message('Paste special'),
    icon: <PasteSpecialIcon size="sm" />,
    edits: true,
    useEnabled: () => {
      const hasOptions = usePasteOptions().options.length > 0;
      const locked = useHomeState(pasteLocked);
      return hasOptions && !locked;
    },
    items: [{type: 'custom', id: 'home-paste-rows', render: close => <PasteSpecialRows close={close} />}],
  },
  sep,
  cmd('home.select-all'),
];

export const HOME_FORMAT_MENU: MenuNode[] = [
  {
    type: 'submenu',
    id: 'home-format-text',
    label: message('Text'),
    icon: <TextFormatIcon size="sm" />,
    items: [
      cmd('bold'),
      cmd('italic'),
      cmd('underline'),
      cmd('strikethrough'),
      sep,
      cmd('home.superscript'),
      cmd('home.subscript'),
      sep,
      {type: 'submenu', id: 'home-format-case', label: message('Capitalization'), icon: <TitleCaseIcon size="sm" />, items: CHANGE_CASE_NODES},
      sep,
      cmd('home.font-size-increase'),
      cmd('home.font-size-decrease'),
      sep,
      cmd('home.language'),
    ],
  },
  {type: 'submenu', id: 'home-format-style', label: message('Paragraph styles'), icon: <TitleCaseIcon size="sm" />, items: paragraphStyleNodes()},
  {
    type: 'submenu',
    id: 'home-format-align',
    label: message('Alignment and indentation'),
    icon: <TextAlignIcon size="sm" />,
    items: [
      cmd('align-left'),
      cmd('align-center'),
      cmd('align-right'),
      cmd('align-justify'),
      sep,
      cmd('indent-increase'),
      cmd('indent-decrease'),
      sep,
      cmd('home.ltr'),
      cmd('home.rtl'),
      sep,
      cmd('home.paragraph-settings', {icon: <ParagraphSettingsIcon size="sm" />}),
    ],
  },
  {type: 'submenu', id: 'home-format-spacing', label: message('Line and paragraph spacing'), icon: <ScrollListIcon size="sm" />, useEnabled: useLinesEnabled, items: lineSpacingNodes()},
  {
    type: 'submenu',
    id: 'home-format-lists',
    label: message('Bullets and numbering'),
    icon: <ListIcon size="sm" />,
    items: [
      {type: 'submenu', id: 'home-format-bullets', label: message('Bullets'), icon: <BulletListIcon size="sm" />, items: listMenuNodes(0)},
      {type: 'submenu', id: 'home-format-numbers', label: message('Numbering'), icon: <NumberedListIcon size="sm" />, items: listMenuNodes(1)},
      {type: 'submenu', id: 'home-format-multi', label: message('Multilevel list'), icon: <MultilevelListIcon size="sm" />, items: listMenuNodes(2)},
    ],
  },
  sep,
  cmd('home.paint-format', {icon: <CopyFormatIcon size="sm" />}),
  cmd('clear-formatting', {icon: <EraserIcon size="sm" />}),
  sep,
];

export const HOME_INSERT_MENU: MenuNode[] = [
  {
    type: 'submenu',
    id: 'home-format-dropcap',
    label: message('Drop cap'),
    icon: <DropCapIcon size="sm" />,
    items: [cmd('home.drop-cap-none'), cmd('home.drop-cap-text'), cmd('home.drop-cap-margin'), sep, cmd('home.dropcap-settings', {icon: false})],
  },
];

