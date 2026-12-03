import {
  BreakIcon,
  CloseIcon,
  CurlyBracketsIcon,
  DeleteIcon,
  DocumentIcon,
  FillColorIcon,
  HashtagIcon,
  HeaderFooterIcon,
  HyphenationIcon,
  LineNumbersIcon,
  MarginsIcon,
  MultiplePagesIcon,
  OrientationIcon,
  PageColumnsIcon,
  ResizePageIcon,
  TuneIcon,
  WatermarkIcon,
} from '@drime-docs/icons';
import {message} from '../../../i18n';
import {toast} from '../../../ui';
import type {CommandContext, OfficeCommand} from '../../../commands/command';
import {useEngineValue} from '../../../engine/engine-context';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {lazyModule} from '../../../shell/deferred';
import {APPLY_TYPE, LINE_RESTART, MARGIN_PRESETS, MarginValues, PAGE_SIZES, SECTION_BREAK} from './constants';
import {DEFAULT_COLUMN_SPACING} from './columns-math';
import {breaksBlocked, ColumnsState, columnsBlocked, layoutState, useColumns, useLayout} from './state';
import {marginsMatch, pageSizeError, readLastMargins, readSection, SectionProps, SECTION_EVENT, sizeMatches} from './page-setup';
import type {LineNumbersProps} from './dialogs/line-numbers-dialog';
import type {HyphenationSettings} from './dialogs/hyphenation-dialog';
import type {PageNumberingResult} from './dialogs/page-numbering-dialog';
import type {WatermarkProps} from './dialogs/watermark-dialog';

const pageMarginsDialog = lazyModule(() => import('./dialogs/page-margins-dialog'));
const pageSizeDialog = lazyModule(() => import('./dialogs/page-size-dialog'));
const columnsDialog = lazyModule(() => import('./dialogs/columns-dialog'));
const lineNumbersDialog = lazyModule(() => import('./dialogs/line-numbers-dialog'));
const hyphenationDialog = lazyModule(() => import('./dialogs/hyphenation-dialog'));
const pageNumberingDialog = lazyModule(() => import('./dialogs/page-numbering-dialog'));
const watermarkDialog = lazyModule(() => import('./dialogs/watermark-dialog'));
const fieldDialog = lazyModule(() => import('./dialogs/field-dialog'));

export function preloadLayoutDialogs() {
  [pageMarginsDialog, pageSizeDialog, columnsDialog, lineNumbersDialog, hyphenationDialog, pageNumberingDialog, watermarkDialog, fieldDialog].forEach(dialog => dialog.preload());
}

const LINE_NUMBERS_EVENT = 'docs:lineNumbers';

const useDocPropsEnabled = () => useLayout(state => !state.docPropsLocked);

function warn(error: ReturnType<typeof message>) {
  toast.danger(error);
}

export const HEADER_FOOTER_PANEL_OPEN = 'docs:headerfooterPanel';

function setHeaderFooterPanel({engine, open}: CommandContext, visible: boolean) {
  const isOpen = !!engine.store.get(HEADER_FOOTER_PANEL_OPEN)?.[0];
  if (isOpen === visible) return;
  engine.store.set(HEADER_FOOTER_PANEL_OPEN, visible);
  open('panel:headerfooter');
}

function editHeaderFooter(footer: boolean) {
  return async (context: CommandContext) => {
    await context.engine.client.host('layoutEditHeaderFooter', footer);
    setHeaderFooterPanel(context, true);
  };
}

const HEADER_FOOTER_COMMANDS: OfficeCommand[] = [
  {
    id: 'layout.headerfooter-panel',
    label: message('Header and footer settings'),
    run: (context, visible: boolean = true) => setHeaderFooterPanel(context, visible),
  },
  {
    id: 'layout.edit-header',
    label: message('Edit header'),
    icon: <HeaderFooterIcon size="sm" />,
    edits: true,
    upstream: 'HeaderFooterTab.onHeaderFooterEditRemove',
    run: editHeaderFooter(false),
  },
  {
    id: 'layout.edit-footer',
    label: message('Edit footer'),
    icon: <HeaderFooterIcon size="sm" />,
    edits: true,
    upstream: 'HeaderFooterTab.onHeaderFooterEditRemove',
    run: editHeaderFooter(true),
  },
  {
    id: 'layout.remove-header',
    label: message('Remove header'),
    icon: <DeleteIcon size="sm" />,
    edits: true,
    upstream: 'HeaderFooterTab.onHeaderFooterEditRemove',
    run: ({engine}) => void engine.client.host('layoutRemoveHeaderFooter', false),
  },
  {
    id: 'layout.remove-footer',
    label: message('Remove footer'),
    icon: <DeleteIcon size="sm" />,
    edits: true,
    upstream: 'HeaderFooterTab.onHeaderFooterEditRemove',
    run: ({engine}) => void engine.client.host('layoutRemoveHeaderFooter', true),
  },
  {
    id: 'layout.close-header-footer',
    label: message('Close headers and footers'),
    icon: <CloseIcon size="sm" />,
    upstream: 'HeaderFooterTab.onTabClose',
    useCommandState: () => ({enabled: useLayout(state => state.inHeader)}),
    run: ({call}) => void call('asc_CancelHdrFtrEditing'),
  },
  {
    id: 'layout.different-first-page',
    label: message('Different first page'),
    edits: true,
    upstream: 'HeaderFooterTab.onDiffFirstChange',
    useCommandState: () => ({
      enabled: useLayout(state => !!state.header && !state.header.locked && !state.headerLocked),
      checked: useLayout(state => !!state.header?.differentFirst),
    }),
    run: ({engine, call}) => void call('HeadersAndFooters_DifferentFirstPage', !layoutState(engine).header?.differentFirst),
  },
  {
    id: 'layout.different-odd-even',
    label: message('Different odd and even pages'),
    edits: true,
    upstream: 'HeaderFooterTab.onDiffOddEvenChange',
    useCommandState: () => ({
      enabled: useLayout(state => !!state.header && !state.header.locked && !state.headerLocked),
      checked: useLayout(state => !!state.header?.differentEvenOdd),
    }),
    run: ({engine, call}) => void call('HeadersAndFooters_DifferentOddandEvenPage', !layoutState(engine).header?.differentEvenOdd),
  },
];

async function openPageNumbering({engine, call}: CommandContext) {
  const state = layoutState(engine);
  const start = state.header ? state.header.startPageNumber : await engine.client.host<number>('layoutSectionStartPage');
  const format = state.header ? state.header.numFormat : undefined;
  const result = await openEngineDialog<{start: number | undefined; format: number | undefined}, PageNumberingResult>(engine, (await pageNumberingDialog()).PageNumberingDialog, {start, format});
  if (!result) return;
  const props: Record<string, unknown> = {__c: 'Asc.SectionPageNumProps', __new: true, Start: result.start};
  if (result.format !== undefined) props.Format = result.format;
  await call('asc_SetSectionPageNumProps', props);
}

const PAGE_NUMBER_COMMANDS: OfficeCommand[] = [
  {
    id: 'layout.page-number-at',
    label: message('Add page numbers'),
    icon: <HashtagIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onInsertPageNumberClick',
    useCommandState: () => ({enabled: useLayout(state => !state.headerFooterLocked)}),
    run: ({call}, value: {where: number; align: number}) => void call('put_PageNum', value.where, value.align),
  },
  {
    id: 'layout.page-number-current',
    label: message('Page number at the cursor'),
    icon: <HashtagIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onPageNumCurrentPosClick',
    useCommandState: () => ({
      enabled: useLayout(state => !(state.paragraphLocked || state.headerLocked || state.richEditLock || state.plainEditLock || state.inEquation)),
    }),
    run: ({call}) => void call('put_PageNum', -1),
  },
  {
    id: 'layout.page-count',
    label: message('Number of pages'),
    icon: <MultiplePagesIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onInsertPageCountClick',
    useCommandState: () => ({
      enabled: useLayout(state => !(state.paragraphLocked || state.headerLocked || state.richEditLock || state.plainEditLock || state.headerFooterLocked || state.inEquation)),
    }),
    run: ({call}) => void call('asc_AddPageCount'),
  },
  {
    id: 'layout.page-numbering',
    label: message('Numbering settings'),
    icon: <HashtagIcon size="sm" />,
    edits: true,
    upstream: 'HeaderFooterTab.onInsertPageNumberMenuClick',
    useCommandState: () => ({enabled: useLayout(state => !(state.paragraphLocked || state.headerLocked || state.headerFooterLocked))}),
    run: context => void openPageNumbering(context),
  },
];

const useFieldEnabled = () =>
  useLayout(
    state => state.inPara && !(state.paragraphLocked || state.headerLocked || state.richEditLock || state.plainEditLock || state.richDelLock || state.plainDelLock),
  );

const FIELD_COMMANDS: OfficeCommand[] = [
  {
    id: 'layout.insert-field',
    label: message('Field'),
    icon: <CurlyBracketsIcon size="sm" />,
    edits: true,
    upstream: 'HeaderFooterTab.onInsFieldClick',
    useCommandState: () => ({enabled: useFieldEnabled()}),
    run: async ({engine, call}) => {
      const value = await openEngineDialog<{initial: string}, string>(engine, (await fieldDialog()).FieldDialog, {initial: ''});
      if (value) await call('asc_AddComplexFieldWithInstruction', value);
    },
  },
  {
    id: 'layout.edit-field',
    label: message('Edit field'),
    edits: true,
    upstream: 'HeaderFooterTab.onInsFieldClick',
    run: async ({engine, call}) => {
      const initial = (await call<string | null>('asc_GetComplexFieldInstruction')) ?? '';
      const value = await openEngineDialog<{initial: string}, string>(engine, (await fieldDialog()).FieldDialog, {initial});
      if (value) await call('asc_EditComplexFieldInstruction', value);
    },
  },
];

const BREAK_COMMANDS: OfficeCommand[] = [
  {id: 'layout.break-page', label: message('Page break'), icon: <BreakIcon size="sm" />, method: 'put_AddPageBreak'},
  {id: 'layout.break-column', label: message('Column break'), icon: <PageColumnsIcon size="sm" />, method: 'put_AddColumnBreak'},
].map(
  (entry): OfficeCommand => ({
    id: entry.id,
    label: entry.label,
    icon: entry.icon,
    edits: true,
    upstream: 'Toolbar.onClickPageBreak',
    useCommandState: () => ({enabled: useLayout(state => !breaksBlocked(state))}),
    run: ({call}) => void call(entry.method),
  }),
);

const SECTION_BREAK_COMMANDS: OfficeCommand[] = [
  {id: 'layout.break-section-next', label: message('Next page'), type: SECTION_BREAK.nextPage},
  {id: 'layout.break-section-continuous', label: message('Continuous'), type: SECTION_BREAK.continuous},
  {id: 'layout.break-section-even', label: message('Even page'), type: SECTION_BREAK.evenPage},
  {id: 'layout.break-section-odd', label: message('Odd page'), type: SECTION_BREAK.oddPage},
].map(
  (entry): OfficeCommand => ({
    id: entry.id,
    label: entry.label,
    edits: true,
    upstream: 'Toolbar.onClickPageBreak',
    useCommandState: () => ({enabled: useLayout(state => !breaksBlocked(state))}),
    run: ({call}) => void call('add_SectionBreak', entry.type),
  }),
);

const EMPTY_PAGE_COMMAND: OfficeCommand = {
  id: 'layout.empty-page',
  label: message('Empty page'),
  icon: <DocumentIcon size="sm" />,
  edits: true,
  upstream: 'Toolbar.onBtnBlankPageClick',
  useCommandState: () => ({enabled: useLayout(state => !(breaksBlocked(state) || state.inControl))}),
  run: ({call}) => void call('asc_AddBlankPage'),
};

function useColumnPresetChecked(index: number): boolean {
  return useColumns(state => columnPreset(state) === index, index === 0);
}

function columnPreset(props: ColumnsState | null): number {
  if (!props) return -1;
  const num = props.equal ? props.num : props.cols.length;
  if (props.equal && num < 4 && (num === 1 || Math.abs(props.space - DEFAULT_COLUMN_SPACING) < 0.1)) return num - 1;
  if (!props.equal && num === 2) {
    const [left, right] = props.cols;
    if (Math.abs(left.space - DEFAULT_COLUMN_SPACING) < 0.1) {
      const width = (props.total - left.space * 2) / 3;
      if (left.w < right.w && Math.abs(left.w - width) < 0.1) return 3;
      if (left.w > right.w && Math.abs(right.w - width) < 0.1) return 4;
    }
  }
  return -1;
}

const COLUMN_PRESETS: {id: string; label: ReturnType<typeof message>; preset: number}[] = [
  {id: 'layout.columns-one', label: message('One'), preset: 0},
  {id: 'layout.columns-two', label: message('Two'), preset: 1},
  {id: 'layout.columns-three', label: message('Three'), preset: 2},
  {id: 'layout.columns-left', label: message('Left'), preset: 3},
  {id: 'layout.columns-right', label: message('Right'), preset: 4},
];

const COLUMN_COMMANDS: OfficeCommand[] = [
  ...COLUMN_PRESETS.map(
    (entry): OfficeCommand => ({
      id: entry.id,
      label: entry.label,
      icon: <PageColumnsIcon size="sm" />,
      edits: true,
      upstream: 'Toolbar.onColumnsSelect',
      useCommandState: () => ({
        enabled: useLayout(state => !columnsBlocked(state)),
        checked: useColumnPresetChecked(entry.preset),
      }),
      run: ({engine}) => void engine.client.host('layoutSetColumnsPreset', entry.preset),
    }),
  ),
  {
    id: 'layout.columns-custom',
    label: message('Custom columns'),
    icon: <TuneIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onColumnsSelect',
    useCommandState: () => ({enabled: useLayout(state => !columnsBlocked(state))}),
    run: async ({engine}) => {
      const columns = await engine.client.host<ColumnsState>('layoutGetColumns');
      const result = await openEngineDialog<{columns: ColumnsState}, unknown>(engine, (await columnsDialog()).ColumnsDialog, {columns});
      if (result) await engine.client.host('layoutSetColumns', result);
    },
  },
];

const ORIENTATION_COMMANDS: OfficeCommand[] = [
  {id: 'layout.orientation-portrait', label: message('Portrait'), portrait: true},
  {id: 'layout.orientation-landscape', label: message('Landscape'), portrait: false},
].map(
  (entry): OfficeCommand => ({
    id: entry.id,
    label: entry.label,
    icon: <OrientationIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onPageOrientSelect',
    useCommandState: () => ({
      enabled: useDocPropsEnabled(),
      checked: useEngineValue('asc_onPageOrient', args => !!args[0] === entry.portrait, entry.portrait),
    }),
    run: ({call}) => void call('change_PageOrient', entry.portrait),
  }),
);

const PAGE_SIZE_COMMANDS: OfficeCommand[] = PAGE_SIZES.filter(entry => !entry.dialogOnly).map(
  (entry): OfficeCommand => ({
    id: `layout.size-${entry.id}`,
    label: entry.label,
    edits: true,
    upstream: 'Toolbar.onPageSizeClick',
    useCommandState: () => ({
      enabled: useDocPropsEnabled(),
      checked: useEngineValue('asc_onDocSize', args => sizeMatches(args[0] as number | undefined, args[1] as number | undefined, entry.size), false),
    }),
    run: async ({engine, call}) => {
      const section = await readSection(engine);
      const problem = pageSizeError(section, entry.size[0], entry.size[1]);
      if (problem) warn(problem);
      else await call('change_DocSize', entry.size[0], entry.size[1]);
    },
  }),
);

const CUSTOM_SIZE_COMMAND: OfficeCommand = {
  id: 'layout.size-custom',
  label: message('Custom size'),
  icon: <ResizePageIcon size="sm" />,
  edits: true,
  upstream: 'Toolbar.onPageSizeClick',
  useCommandState: () => ({enabled: useDocPropsEnabled()}),
  run: async ({engine, call}) => {
    const section = await readSection(engine);
    const result = await openEngineDialog<{section: SectionProps}, {width: number; height: number}>(engine, (await pageSizeDialog()).PageSizeDialog, {section});
    if (result) await call('change_DocSize', result.width, result.height);
  },
};

async function applyMargins({engine, call}: CommandContext, value: MarginValues) {
  const section = await readSection(engine);
  const problem = pageSizeError(section, undefined, undefined, value[1], value[3], value[0], value[2]);
  if (problem) {
    warn(problem);
    return;
  }
  await call('asc_SetSectionProps', {
    __c: 'Asc.CDocumentSectionProps',
    __new: true,
    TopMargin: value[0],
    LeftMargin: value[1],
    BottomMargin: value[2],
    RightMargin: value[3],
  });
}

function useMarginsChecked(value: MarginValues): boolean {
  return useEngineValue(SECTION_EVENT, args => marginsMatch(args[0] as Parameters<typeof marginsMatch>[0], value), false);
}

const MARGIN_COMMANDS: OfficeCommand[] = [
  ...MARGIN_PRESETS.map(
    (entry): OfficeCommand => ({
      id: `layout.margins-${entry.id}`,
      label: entry.label,
      icon: <MarginsIcon size="sm" />,
      edits: true,
      upstream: 'Toolbar.onPageMarginsSelect',
      useCommandState: () => ({enabled: useDocPropsEnabled(), checked: useMarginsChecked(entry.value)}),
      run: context => void applyMargins(context, entry.value),
    }),
  ),
  {
    id: 'layout.margins-last',
    label: message('Last custom'),
    icon: <MarginsIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onPageMarginsSelect',
    useCommandState: () => {
      const enabled = useDocPropsEnabled();
      const value = readLastMargins();
      const checked = useEngineValue(SECTION_EVENT, args => !!value && marginsMatch(args[0] as Parameters<typeof marginsMatch>[0], value), false);
      return {enabled, checked};
    },
    run: context => {
      const value = readLastMargins();
      if (value) void applyMargins(context, value);
    },
  },
  {
    id: 'layout.margins-custom',
    label: message('Custom'),
    icon: <MarginsIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onPageMarginsSelect',
    useCommandState: () => ({enabled: useDocPropsEnabled()}),
    run: async ({engine, call}) => {
      const section = await readSection(engine);
      const result = await openEngineDialog<{section: SectionProps}, Record<string, unknown>>(engine, (await pageMarginsDialog()).PageMarginsDialog, {section});
      if (result) await call('asc_SetSectionProps', result);
    },
  },
];

const PAGE_DECOR_COMMANDS: OfficeCommand[] = [
  {
    id: 'layout.page-color',
    label: message('Page background'),
    icon: <FillColorIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onSelectPageColor',
    useCommandState: () => ({enabled: useDocPropsEnabled()}),
    run: ({engine}, rgb: [number, number, number] | null) => void engine.client.host('layoutSetPageColor', rgb),
  },
  {
    id: 'layout.watermark',
    label: message('Custom watermark'),
    icon: <WatermarkIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onWatermarkSelect',
    useCommandState: () => ({enabled: useLayout(state => !state.headerLocked)}),
    run: async ({engine}) => {
      const watermark = await engine.client.host<WatermarkProps>('layoutWatermarkOpen');
      const result = await openEngineDialog<{watermark: WatermarkProps}, unknown>(engine, (await watermarkDialog()).WatermarkDialog, {watermark});
      await engine.client.host(result ? 'layoutWatermarkApply' : 'layoutWatermarkCancel', result);
    },
  },
  {
    id: 'layout.watermark-remove',
    label: message('Remove watermark'),
    icon: <DeleteIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onWatermarkSelect',
    useCommandState: () => ({enabled: useLayout(state => !state.headerLocked)}),
    run: ({call}) => void call('asc_WatermarkRemove'),
  },
];

function useLineNumberChecked(restart: number | null): boolean {
  return useEngineValue(
    LINE_NUMBERS_EVENT,
    args => (restart === null ? !args[0] : (args[0] as LineNumbersProps | null)?.Restart === restart),
    restart === null,
  );
}

const useLineNumbersEnabled = () => useLayout(state => !(state.docPropsLocked || (state.inImage && state.inPara)));

const LINE_NUMBER_COMMANDS: OfficeCommand[] = [
  {
    id: 'layout.line-numbers-none',
    label: message('None'),
    icon: <LineNumbersIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onLineNumbersSelect',
    useCommandState: () => ({enabled: useLineNumbersEnabled(), checked: useLineNumberChecked(null)}),
    run: ({call}) => void call('asc_SetLineNumbersProps', APPLY_TYPE.current, null),
  },
  ...[
    {id: 'layout.line-numbers-continuous', label: message('Continuous'), restart: LINE_RESTART.continuous},
    {id: 'layout.line-numbers-page', label: message('Restart each page'), restart: LINE_RESTART.newPage},
    {id: 'layout.line-numbers-section', label: message('Restart each section'), restart: LINE_RESTART.newSection},
  ].map(
    (entry): OfficeCommand => ({
      id: entry.id,
      label: entry.label,
      edits: true,
      upstream: 'Toolbar.onLineNumbersSelect',
      useCommandState: () => ({enabled: useLineNumbersEnabled(), checked: useLineNumberChecked(entry.restart)}),
      run: ({engine}) => void engine.client.host('layoutSetLineNumberRestart', entry.restart),
    }),
  ),
  {
    id: 'layout.line-numbers-suppress',
    label: message('Suppress for current paragraph'),
    edits: true,
    upstream: 'Toolbar.onLineNumbersSelect',
    useCommandState: () => ({enabled: useLineNumbersEnabled(), checked: useLayout(state => state.suppressLineNumbers)}),
    run: ({call, engine}) => void call('asc_SetParagraphSuppressLineNumbers', !layoutState(engine).suppressLineNumbers),
  },
  {
    id: 'layout.line-numbers-custom',
    label: message('Line numbering options'),
    edits: true,
    upstream: 'Toolbar.onLineNumbersSelect',
    useCommandState: () => ({enabled: useLineNumbersEnabled()}),
    run: async ({engine, call}) => {
      const current = await engine.client.host<LineNumbersProps | null>('layoutGetLineNumbers');
      const result = await openEngineDialog<{current: LineNumbersProps | null}, {type: number; props: unknown}>(engine, (await lineNumbersDialog()).LineNumbersDialog, {current});
      if (result) await call('asc_SetLineNumbersProps', result.type, result.props);
    },
  },
];

const HYPHENATION_COMMANDS: OfficeCommand[] = [
  {
    id: 'layout.hyphenation-none',
    label: message('None'),
    icon: <HyphenationIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onHyphenationSelect',
    useCommandState: () => ({enabled: useDocPropsEnabled(), checked: useLayout(state => !state.autoHyphenation)}),
    run: ({engine}) => void engine.client.host('layoutSetAutoHyphenation', false),
  },
  {
    id: 'layout.hyphenation-auto',
    label: message('Automatic'),
    edits: true,
    upstream: 'Toolbar.onHyphenationSelect',
    useCommandState: () => ({enabled: useDocPropsEnabled(), checked: useLayout(state => state.autoHyphenation)}),
    run: ({engine}) => void engine.client.host('layoutSetAutoHyphenation', true),
  },
  {
    id: 'layout.hyphenation-custom',
    label: message('Hyphenation options'),
    edits: true,
    upstream: 'Toolbar.onHyphenationSelect',
    useCommandState: () => ({enabled: useDocPropsEnabled()}),
    run: async ({engine}) => {
      const settings = await engine.client.host<HyphenationSettings>('layoutGetHyphenation');
      const result = await openEngineDialog<{settings: HyphenationSettings}, HyphenationSettings>(engine, (await hyphenationDialog()).HyphenationDialog, {settings});
      if (result) await engine.client.host('layoutSetHyphenation', result);
    },
  },
];

export const LAYOUT_COMMANDS: OfficeCommand[] = [
  ...HEADER_FOOTER_COMMANDS,
  ...PAGE_NUMBER_COMMANDS,
  ...FIELD_COMMANDS,
  ...BREAK_COMMANDS,
  ...SECTION_BREAK_COMMANDS,
  EMPTY_PAGE_COMMAND,
  ...COLUMN_COMMANDS,
  ...ORIENTATION_COMMANDS,
  ...PAGE_SIZE_COMMANDS,
  CUSTOM_SIZE_COMMAND,
  ...MARGIN_COMMANDS,
  ...PAGE_DECOR_COMMANDS,
  ...LINE_NUMBER_COMMANDS,
  ...HYPHENATION_COMMANDS,
];
