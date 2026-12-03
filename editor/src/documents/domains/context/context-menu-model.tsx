import type {ReactNode} from 'react';
import {
  AlignCenterIcon,
  AlignJustifyIcon,
  AlignLeftIcon,
  AlignRightIcon,
  AlphabetIcon,
  BreakIcon,
  ChartIcon,
  CloseSquareIcon,
  CommentAddIcon,
  CopyLineIcon,
  CurlyBracketsIcon,
  CutIcon,
  DeleteIcon,
  DropCapIcon,
  EraserIcon,
  ImageIcon,
  LinkChainIcon,
  LinkIcon,
  ListIcon,
  ParagraphSettingsIcon,
  PasteLineIcon,
  PasteTextIcon,
  PencilLineIcon,
  PilcrowIcon,
  PlusIcon,
  PrinterIcon,
  RedoIcon,
  RefreshLineIcon,
  SettingsIcon,
  ShapeIcon,
  TableIcon,
  TextFormatIcon,
  TextHorizontalIcon,
  TextRotateDownIcon,
  TextRotateUpIcon,
  TickSquareIcon,
  UndoIcon,
  VerticalAlignBottomIcon,
  VerticalAlignMiddleIcon,
  VerticalAlignTopIcon,
} from '@drime-docs/icons';
import {message, MessageDescriptor} from '../../../i18n';
import type {ShortcutDef} from '../../../commands/command';
import type {WireObject} from '../../../engine/engine-client';
import {L} from './labels';

export type Label = MessageDescriptor | string;

interface RowFlag {
  v: boolean;
  d: boolean;
  c: boolean;
}

interface EquationCall {
  type: number;
  callback: string;
  value?: unknown;
}

interface EquationRow {
  k: string;
  d: boolean;
  eq?: EquationCall;
  sub?: EquationRow[];
}

export interface MenuSnapshot {
  menu: 'text' | 'table' | 'picture' | 'hl' | 'hdrftr' | 'view' | 'viewPdf' | 'forms';
  x: number;
  y: number;
  rows: Record<string, RowFlag>;
  header?: boolean;
  pageNum?: number;
  advancedLabel?: string;
  removeControlLabel?: string;
  removeFormLabel?: string;
  hyperlink?: WireObject | null;
  addHyperlinkText?: string | null;
  list?: {start: number; calculated: number; format: number; level: number; listId: number; bullet: boolean};
  spell?: {misspelled: boolean; variants: string[] | null; disabled: boolean; lang: number | null; word?: string};
  equation?: {present: boolean; rows: EquationRow[]; inputType: 'Unicode' | 'LaTeX' | null; isInline: boolean};
  isChart?: boolean;
  isSmartArtInternal?: boolean;
  trackedChange?: boolean;
}

export interface RowAction {
  command?: string;
  value?: unknown;
  action?: string;
  payload?: unknown;
  equation?: EquationCall;
}

export type Row =
  | {type: 'item'; key: string; label: Label; icon?: ReactNode; disabled: boolean; checked?: boolean; shortcut?: ShortcutDef; action: RowAction}
  | {type: 'sep'; key: string}
  | {type: 'sub'; key: string; label: MessageDescriptor; icon?: ReactNode; disabled: boolean; items: Row[]}
  | {type: 'node'; key: string; id: string}
  | {type: 'cmd'; key: string; id: string}
  | {type: 'languages'; key: string; label: MessageDescriptor; disabled: boolean; current: number | null};

const TOC_LEVEL_MENU = 'references.menu-toc-level';

const C = {
  cut: 'home.cut',
  copy: 'home.copy',
  paste: 'home.paste',
  print: 'file.print-selection',
  paragraphAdvanced: 'home.paragraph-settings',
  dropCapSettings: 'home.dropcap-settings',
  frameSettings: 'home.frame-settings',
  styleSave: 'home.style-save',
  styleUpdate: 'home.style-update',
  numberingValue: 'home.numbering-value',
  listIndents: 'home.list-indents',
  addHyperlink: 'references.hyperlink',
  editHyperlink: 'references.hyperlink-edit',
  caption: 'references.caption',
  tocSettings: 'references.toc-settings',
  tocUpdate: 'references.toc-update',
  tocUpdatePages: 'references.toc-update-pages',
  tocRemove: 'references.toc-remove',
  copyHyperlink: 'references.hyperlink-copy',
  removeHyperlink: 'references.hyperlink-remove',
  fieldEdit: 'references.field-edit',
  controlSettings: 'references.control-settings',
  comment: 'review.add-comment',
  trackChanges: 'review.track',
  accept: 'review.accept-selection',
  reject: 'review.reject-selection',
  tableInsertSeveral: 'tables.insert-several',
  tableDeleteCells: 'tables.delete-cells',
  tableMerge: 'tables.merge',
  tableSplit: 'tables.split',
  tableDistributeRows: 'tables.distribute-rows',
  tableDistributeCols: 'tables.distribute-columns',
  tableAdvanced: 'tables.properties',
  imageAdvanced: 'media.advanced',
  chartEdit: 'media.edit-chart-data',
  editObject: 'media.edit-object',
  replaceFile: 'media.replace-from-device',
  replaceUrl: 'media.replace-from-url',
  replaceStorage: 'media.replace-from-storage',
  rotateRight: 'media.rotate-right',
  rotateLeft: 'media.rotate-left',
  flipH: 'media.flip-horizontal',
  flipV: 'media.flip-vertical',
  cropToggle: 'media.crop',
  cropFill: 'media.crop-fill',
  cropFit: 'media.crop-fit',
  resetCrop: 'media.reset-crop',
  originalSize: 'media.actual-size',
  editPoints: 'media.edit-points',
  convertToShape: 'media.convert-to-shapes',
  wrapPolygon: 'media.edit-wrap-boundary',
  group: 'media.group',
  ungroup: 'media.ungroup',
  horizontalLineSettings: 'media.horizontal-line-settings',
} as const;

const KEYS: Record<string, ShortcutDef> = {
  cut: {key: 'X', mod: true},
  copy: {key: 'C', mod: true},
  paste: {key: 'V', mod: true},
  link: {key: 'K', mod: true},
  comment: {key: 'M', mod: true, alt: true},
  clear: {key: '\\', mod: true},
};

const ICON = {
  cut: <CutIcon size="sm" />,
  copy: <CopyLineIcon size="sm" />,
  paste: <PasteLineIcon size="sm" />,
  print: <PrinterIcon size="sm" />,
  link: <LinkIcon size="sm" />,
  comment: <CommentAddIcon size="sm" />,
  remove: <DeleteIcon size="sm" />,
  review: <PencilLineIcon size="sm" />,
  clear: <EraserIcon size="sm" />,
  undo: <UndoIcon size="sm" />,
  redo: <RedoIcon size="sm" />,
  accept: <TickSquareIcon size="sm" />,
  reject: <CloseSquareIcon size="sm" />,
  spelling: <AlphabetIcon size="sm" />,
  paragraph: <PilcrowIcon size="sm" />,
  table: <TableIcon size="sm" />,
  list: <ListIcon size="sm" />,
  field: <CurlyBracketsIcon size="sm" />,
  image: <ImageIcon size="sm" />,
  shape: <ShapeIcon size="sm" />,
  chart: <ChartIcon size="sm" />,
  pastePlain: <PasteTextIcon size="sm" />,
  breakBefore: <BreakIcon size="sm" />,
  keepLines: <LinkChainIcon size="sm" />,
  paragraphSettings: <ParagraphSettingsIcon size="sm" />,
  settings: <SettingsIcon size="sm" />,
  dropCap: <DropCapIcon size="sm" />,
  style: <TextFormatIcon size="sm" />,
  add: <PlusIcon size="sm" />,
  refresh: <RefreshLineIcon size="sm" />,
  align: <AlignLeftIcon size="sm" />,
  direction: <TextRotateUpIcon size="sm" />,
};

const V_ALIGN: Record<string, ReactNode> = {
  Top: <VerticalAlignTopIcon size="sm" />,
  Center: <VerticalAlignMiddleIcon size="sm" />,
  Bottom: <VerticalAlignBottomIcon size="sm" />,
};

const H_ALIGN: Record<number, ReactNode> = {
  0: <AlignRightIcon size="sm" />,
  1: <AlignLeftIcon size="sm" />,
  2: <AlignCenterIcon size="sm" />,
  3: <AlignJustifyIcon size="sm" />,
};

const DIRECTION = {
  horizontal: <TextHorizontalIcon size="sm" />,
  down: <TextRotateDownIcon size="sm" />,
  up: <TextRotateUpIcon size="sm" />,
};

const PASTE_PLAIN = 'context.paste-plain';

function tidy(rows: (Row | null)[]): Row[] {
  const out: Row[] = [];
  rows.forEach(row => {
    if (!row) return;
    if (row.type === 'sub') {
      const items = tidy(row.items);
      if (!items.some(item => item.type !== 'sep')) return;
      out.push({...row, items});
      return;
    }
    if (row.type === 'sep' && (!out.length || out[out.length - 1].type === 'sep')) return;
    out.push(row);
  });
  while (out.length && out[out.length - 1].type === 'sep') out.pop();
  return out;
}

export function buildContextRows(s: MenuSnapshot): Row[] {
  const r = s.rows;
  const hidden = (name?: string) => !!(name && r[name] && !r[name].v);
  const item = (name: string, label: Label, action: RowAction, icon?: ReactNode, shortcut?: ShortcutDef): Row | null => {
    if (hidden(name)) return null;
    return {type: 'item', key: name, label, icon, action, shortcut, disabled: !!r[name]?.d, checked: r[name]?.c ? true : undefined};
  };
  const sep = (name?: string): Row | null => (hidden(name) ? null : {type: 'sep', key: name ?? 'sep'});
  const sub = (name: string, label: MessageDescriptor, items: (Row | null)[], icon?: ReactNode): Row | null => {
    if (hidden(name)) return null;
    return {type: 'sub', key: name, label, icon, disabled: !!r[name]?.d, items: tidy(items)};
  };
  const group = (key: string, label: MessageDescriptor, items: (Row | null)[], icon?: ReactNode): Row => ({type: 'sub', key, label, icon, disabled: false, items: tidy(items)});
  const command = (id: string): Row => ({type: 'cmd', key: id, id});
  const whenEnabled = (row: Row | null) => (row && row.type === 'item' && row.disabled ? null : row);
  const when = (condition: boolean, rows: (Row | null)[]) => (condition ? rows : []);
  const tocEditRows = (): (Row | null)[] => [
    sep(),
    {type: 'node', key: 'tocLevels', id: TOC_LEVEL_MENU},
    sep(),
    item('tocRemove', L.textRemove, {command: C.tocRemove}, ICON.remove),
  ];

  const clipboard = (action: 'cut' | 'copy' | 'paste') => ({command: C[action], action});
  const pastePlain = (pasteName: string): Row | null =>
    hidden(pasteName) ? null : {type: 'item', key: `${pasteName}Plain`, label: message('Paste without formatting'), icon: ICON.pastePlain, disabled: !!r[pasteName]?.d, action: {command: PASTE_PLAIN}};
  const reviewRow = (action: 'accept' | 'reject') => ({command: C[action], action});
  const onChange = s.trackedChange === true;

  const linkRows = (suffix: 'Pic' | 'Table' | 'Para' | 'HL') => [
    item(`menuAddHyperlink${suffix}`, message('Insert link'), {command: C.addHyperlink, value: s.addHyperlinkText ?? ''}, ICON.link, KEYS.link),
    sub(
      `menuHyperlink${suffix}`,
      L.hyperlinkText,
      [
        item(`menuEditHyperlink${suffix}`, L.editHyperlinkText, {command: C.editHyperlink, value: s.hyperlink}),
        item(`menuCopyHyperlink${suffix}`, L.copyHyperlinkText, {command: C.copyHyperlink, action: 'copyHyperlink'}),
        item(`menuRemoveHyperlink${suffix}`, L.removeHyperlinkText, {command: C.removeHyperlink, action: 'removeHyperlink'}),
      ],
      ICON.link,
    ),
  ];

  const acceptRejectRows = (prefix: 'Para' | 'Table' | 'Img') =>
    when(onChange, [
      item(`menu${prefix}Accept`, L.textAccept, reviewRow('accept'), ICON.accept),
      item(`menu${prefix}Reject`, L.textReject, reviewRow('reject'), ICON.reject),
    ]);

  const fieldRows = (prefix: 'Para' | 'Table') =>
    group(`menu${prefix}Field`, message('Field'), [
      item(`menu${prefix}RefreshField`, L.textRefreshField, {action: 'refreshField'}),
      item(`menu${prefix}EditField`, L.textEditField, {command: C.fieldEdit}),
      item(`menu${prefix}FieldCodes`, L.textFieldCodes, {action: 'fieldCodes'}),
    ], ICON.field);

  const listRows = (prefix: 'Para' | 'Table') => {
    const bullet = s.list?.bullet;
    return [
      item(`menu${prefix}StartNewList`, bullet ? L.textSeparateList : L.textStartNewList, {action: 'restartNumbering', payload: s.list?.start}),
      item(`menu${prefix}StartNumberingFrom`, L.textStartNumberingFrom, {command: C.numberingValue, value: s.list}),
      item(`menu${prefix}ContinueNumbering`, bullet ? L.textJoinList : L.textContinueNumbering, {action: 'continueNumbering'}),
      item(`menu${prefix}ListIndents`, L.textIndents, {command: C.listIndents, value: s.list}),
    ];
  };

  const styleRows = [
    item('menuStyleSave', L.saveStyleText, {command: C.styleSave}, ICON.add),
    item('menuStyleUpdate', message('Update style'), {command: C.styleUpdate}, ICON.refresh),
  ];

  const equationRows = (rows: EquationRow[], keyPrefix = 'eq'): Row[] =>
    tidy(
      rows.map((row, index) => {
        const key = `${keyPrefix}${index}`;
        if (row.sub) {
          return {type: 'sub', key, label: L[row.k as keyof typeof L], disabled: row.d, items: equationRows(row.sub, `${key}.`)};
        }
        return {type: 'item', key, label: L[row.k as keyof typeof L], disabled: row.d, action: {equation: row.eq}};
      }),
    );

  const equationSettings = (name: string): (Row | null)[] => {
    const eq = s.equation;
    if (!eq?.present || hidden(name)) return [];
    const view = (label: MessageDescriptor, all: boolean, linear: boolean): Row => ({
      type: 'item',
      key: `view${all}${linear}`,
      label,
      disabled: !!r[name]?.d,
      action: {action: 'equationConvert', payload: {all, linear}},
    });
    const inputType = (label: MessageDescriptor, value: 'Unicode' | 'LaTeX'): Row => ({
      type: 'item',
      key: `input${value}`,
      label,
      disabled: !!r[name]?.d,
      checked: eq.inputType === value ? true : undefined,
      action: {action: 'equationInputType', payload: value},
    });
    return [
      view(L.currProfText, false, false),
      view(L.currLinearText, false, true),
      view(L.allProfText, true, false),
      view(L.allLinearText, true, true),
      {type: 'sep', key: 'eqa'},
      inputType(L.unicodeText, 'Unicode'),
      inputType(L.latexText, 'LaTeX'),
      {type: 'sep', key: 'eqb'},
      {
        type: 'item',
        key: 'display',
        label: eq.isInline ? L.eqToDisplayText : L.eqToInlineText,
        disabled: !!r[name]?.d,
        action: {action: 'equationDisplay', payload: !eq.isInline},
      },
    ];
  };

  const equationGroup = (settingsName: string, captionName?: string): Row =>
    group('menuEquation', message('Equation'), [
      ...(s.equation?.present ? equationRows(s.equation.rows) : []),
      {type: 'sep', key: 'eq-settings'},
      ...equationSettings(settingsName),
      {type: 'sep', key: 'eq-caption'},
      captionName ? item(captionName, L.txtInsertCaption, {command: C.caption}) : null,
    ]);

  const spell = s.spell;
  const spellVariants = (keyPrefix: string): Row[] => {
    if (!spell?.misspelled) return [];
    if (!spell.variants) {
      return [{type: 'item', key: `${keyPrefix}-loading`, label: L.loadSpellText, disabled: true, action: {}}];
    }
    const word = (variant: string, index: number): Row => ({
      type: 'item',
      key: `${keyPrefix}-${index}`,
      label: variant,
      disabled: spell.disabled,
      action: {action: 'replaceSpell', payload: variant},
    });
    const first = spell.variants.slice(0, 3).map(word);
    const more = spell.variants.slice(3).map((variant, index) => word(variant, index + 3));
    return more.length ? [...first, {type: 'sub', key: `${keyPrefix}-more`, label: L.moreText, disabled: spell.disabled, items: more}] : first;
  };
  const languageRow = (name: string): Row | null =>
    hidden(name) ? null : {type: 'languages', key: name, label: L.langText, disabled: !!r[name]?.d, current: spell?.lang ?? null};
  const spellingGroup = (prefix: 'Para' | 'Table', languageName: string) =>
    group(`menuSpelling${prefix}`, message('Spelling'), [
      item(`menuIgnoreSpell${prefix}`, L.ignoreSpellText, {action: 'ignoreSpell', payload: false}),
      item(`menuIgnoreAllSpell${prefix}`, L.ignoreAllSpellText, {action: 'ignoreSpell', payload: true}),
      {type: 'sep', key: 'spell-lang'},
      languageRow(languageName),
    ], ICON.spelling);

  const objectLabel = (): {label: MessageDescriptor; icon: ReactNode} => {
    switch (s.advancedLabel) {
      case 'imageText':
        return {label: message('Image'), icon: ICON.image};
      case 'shapeText':
        return {label: message('Shape'), icon: ICON.shape};
      case 'chartText':
        return {label: message('Chart'), icon: ICON.chart};
      default:
        return {label: message('Object'), icon: ICON.shape};
    }
  };

  const pictureRows = (): (Row | null)[] => {
    const advanced = L[(s.advancedLabel ?? 'advancedText') as keyof typeof L];
    const align = (name: string, value: string | number, label: MessageDescriptor) => item(name, label, {action: 'imgAlign', payload: value});
    const object = objectLabel();
    return [
      item('menuImgCut', L.textCut, clipboard('cut'), ICON.cut, KEYS.cut),
      item('menuImgCopy', L.textCopy, clipboard('copy'), ICON.copy, KEYS.copy),
      item('menuImgPaste', L.textPaste, clipboard('paste'), ICON.paste, KEYS.paste),
      whenEnabled(item('menuImgPrint', L.txtPrintSelection, {command: C.print, action: 'printSelection'}, ICON.print)),
      sep(),
      ...linkRows('Pic'),
      sep(),
      ...acceptRejectRows('Img'),
      item('menuEditObject', L.textEditObject, {command: C.editObject}),
      item('menuChartEdit', L.editChartText, {command: C.chartEdit}),
      group('menuObject', object.label, [
        sub('menuImageArrange', L.textArrange, [
          item('arrangeFront', L.textArrangeFront, {action: 'imgArrange', payload: 'BringToFront'}),
          item('arrangeBack', L.textArrangeBack, {action: 'imgArrange', payload: 'SendToBack'}),
          item('arrangeForward', L.textArrangeForward, {action: 'imgArrange', payload: 'BringForward'}),
          item('arrangeBackward', L.textArrangeBackward, {action: 'imgArrange', payload: 'BringBackward'}),
          sep(),
          item('mnuGroup', L.txtGroup, {command: C.group, action: 'imgGroup', payload: 1}),
          item('mnuUnGroup', L.txtUngroup, {command: C.ungroup, action: 'imgGroup', payload: -1}),
        ]),
        sub('menuImageAlign', L.textAlign, [
          align('alignLeft', 'ALIGN_LEFT', L.textShapeAlignLeft),
          align('alignCenter', 'ALIGN_CENTER', L.textShapeAlignCenter),
          align('alignRight', 'ALIGN_RIGHT', L.textShapeAlignRight),
          align('alignTop', 'ALIGN_TOP', L.textShapeAlignTop),
          align('alignMiddle', 'ALIGN_MIDDLE', L.textShapeAlignMiddle),
          align('alignBottom', 'ALIGN_BOTTOM', L.textShapeAlignBottom),
          sep(),
          align('distributeHor', 6, L.txtDistribHor),
          align('distributeVert', 7, L.txtDistribVert),
        ]),
        sub('menuImageWrap', L.textWrap, [
          item('wrapInline', L.txtInline, {action: 'imgWrap', payload: 'Inline'}),
          sep(),
          item('wrapSquare', L.txtSquare, {action: 'imgWrap', payload: 'Square'}),
          item('wrapTight', L.txtTight, {action: 'imgWrap', payload: 'Tight'}),
          item('wrapThrough', L.txtThrough, {action: 'imgWrap', payload: 'Through'}),
          item('wrapTopAndBottom', L.txtTopAndBottom, {action: 'imgWrap', payload: 'TopAndBottom'}),
          sep(),
          item('wrapInFront', L.txtInFront, {action: 'imgWrap', payload: 'InFront'}),
          item('wrapBehind', L.txtBehind, {action: 'imgWrap', payload: 'Behind'}),
          sep(),
          item('menuWrapPolygon', L.textEditWrapBoundary, {command: C.wrapPolygon, action: 'imgWrapPolygon'}),
        ]),
        sub('menuImgRotate', L.textRotate, [
          item('rotate90', L.textRotate90, {command: C.rotateRight, action: 'imgRotate', payload: 1}),
          item('rotate270', L.textRotate270, {command: C.rotateLeft, action: 'imgRotate', payload: 0}),
          sep(),
          item('flipH', L.textFlipH, {command: C.flipH, action: 'imgFlip', payload: 1}),
          item('flipV', L.textFlipV, {command: C.flipV, action: 'imgFlip', payload: 0}),
        ]),
        sub('menuShapesMerge', L.textShapesMerge, [
          item('merge_unite', L.textShapesUnion, {action: 'imgMerge', payload: 'unite'}),
          item('merge_exclude', L.textShapesCombine, {action: 'imgMerge', payload: 'exclude'}),
          item('merge_divide', L.textShapesFragment, {action: 'imgMerge', payload: 'divide'}),
          item('merge_intersect', L.textShapesIntersect, {action: 'imgMerge', payload: 'intersect'}),
          item('merge_subtract', L.textShapesSubstract, {action: 'imgMerge', payload: 'subtract'}),
        ]),
        sep(),
        sub('menuImgCrop', L.textCrop, [
          item('cropToggle', L.textCrop, {command: C.cropToggle, action: 'imgCrop', payload: !r.cropToggle?.c}),
          item('cropFill', L.textCropFill, {command: C.cropFill, action: 'imgCropFill'}),
          item('cropFit', L.textCropFit, {command: C.cropFit, action: 'imgCropFit'}),
        ]),
        item('menuImgResetCrop', L.textResetCrop, {command: C.resetCrop, action: 'imgResetCrop'}),
        item('menuOriginalSize', L.originalSizeText, {command: C.originalSize, action: 'imgOriginalSize'}),
        sub('menuImgReplace', L.textReplace, [
          item('replaceFile', L.textFromFile, {command: C.replaceFile}),
          item('replaceUrl', L.textFromUrl, {command: C.replaceUrl}),
          item('replaceStorage', L.textFromStorage, {command: C.replaceStorage}),
        ]),
        sep(),
        item('menuImgEditPoints', L.textEditPoints, {command: C.editPoints, action: 'imgEditPoints'}),
        item('menuImgConvertToShape', L.textConvertToShape, {command: C.convertToShape, action: 'imgConvert'}),
        item('menuImgStretchContentControl', L.textStretchControl, {action: 'stretchControl'}),
        sep(),
        item('menuInsertCaption', L.txtInsertCaption, {command: C.caption}),
        item('menuSaveAsPicture', L.textSaveAsPicture, {action: 'saveAsPicture'}),
        sep(),
        item('menuImageAdvanced', advanced, {command: C.imageAdvanced}),
      ], object.icon),
      group('menuImgControl', L.textContentControls, [
        item('menuImgRemoveControl', s.removeControlLabel ? L[s.removeControlLabel as keyof typeof L] : L.textRemoveControl, {action: 'removeControl'}, ICON.remove),
        item('menuImgControlSettings', L.textEditControls, {command: C.controlSettings}),
      ]),
    ];
  };

  const hlRows = (): (Row | null)[] => [
    item('menuHLCut', L.textCut, clipboard('cut'), ICON.cut, KEYS.cut),
    item('menuHLCopy', L.textCopy, clipboard('copy'), ICON.copy, KEYS.copy),
    item('menuHLPaste', L.textPaste, clipboard('paste'), ICON.paste, KEYS.paste),
    whenEnabled(item('menuHLPrint', L.txtPrintSelection, {command: C.print, action: 'printSelection'}, ICON.print)),
    sep('menuHLHyperlinkSeparator'),
    ...linkRows('HL'),
    sep(),
    item('menuHLInsertCaption', L.txtInsertCaption, {command: C.caption}),
    item('menuHLAdvanced', L.textHorizontalLineSettings, {command: C.horizontalLineSettings}),
  ];

  const tableRows = (): (Row | null)[] => {
    const hAlign = (name: string, value: number, label: MessageDescriptor) => item(name, label, {action: 'paraAlign', payload: value}, H_ALIGN[value]);
    const misspelled = !hidden('menuSpellCheckTable');
    return [
      ...when(misspelled, [...spellVariants('tableSpell'), spellingGroup('Table', 'langTableMenu')]),
      sep(),
      item('menuTableCut', L.textCut, clipboard('cut'), ICON.cut, KEYS.cut),
      item('menuTableCopy', L.textCopy, clipboard('copy'), ICON.copy, KEYS.copy),
      item('menuTablePaste', L.textPaste, clipboard('paste'), ICON.paste, KEYS.paste),
      pastePlain('menuTablePaste'),
      whenEnabled(item('menuTablePrint', L.txtPrintSelection, {command: C.print, action: 'printSelection'}, ICON.print)),
      sep(),
      ...linkRows('Table'),
      item('menuAddCommentTable', L.addCommentText, {command: C.comment}, ICON.comment, KEYS.comment),
      sep(),
      ...acceptRejectRows('Table'),
      item('menuTableFollow', L.textFollow, {action: 'followMove'}),
      group('menuTable', message('Table'), [
        sub('menuTableSelectText', L.selectText, [
          item('tableSelectRow', L.rowText, {action: 'tableSelect', payload: 0}),
          item('tableSelectColumn', L.columnText, {action: 'tableSelect', payload: 1}),
          item('tableSelectCell', L.cellText, {action: 'tableSelect', payload: 2}),
          item('tableSelectTable', L.tableText, {action: 'tableSelect', payload: 3}),
        ]),
        sub('menuTableInsertText', L.insertText, [
          item('tableInsertLeft', L.insertColumnLeftText, {action: 'tableInsert', payload: 0}),
          item('tableInsertRight', L.insertColumnRightText, {action: 'tableInsert', payload: 1}),
          item('tableInsertAbove', L.insertRowAboveText, {action: 'tableInsert', payload: 2}),
          item('tableInsertBelow', L.insertRowBelowText, {action: 'tableInsert', payload: 3}),
          item('tableInsertSeveral', L.textSeveral, {command: C.tableInsertSeveral}),
        ]),
        sub('menuTableDeleteText', L.deleteText, [
          item('tableDeleteRow', L.rowText, {action: 'tableDelete', payload: 0}),
          item('tableDeleteColumn', L.columnText, {action: 'tableDelete', payload: 1}),
          item('tableDeleteTable', L.tableText, {action: 'tableDelete', payload: 2}),
          item('tableDeleteCells', L.textCells, {command: C.tableDeleteCells}),
        ]),
        sep('tableSep1'),
        item('mnuTableMerge', L.mergeCellsText, {command: C.tableMerge, action: 'tableMerge'}),
        command('tables.unmerge'),
        item('mnuTableSplit', L.splitCellsText, {command: C.tableSplit}),
        sep('tableSep2'),
        item('menuTableDistRows', L.textDistributeRows, {command: C.tableDistributeRows, action: 'tableDistribute', payload: false}),
        item('menuTableDistCols', L.textDistributeCols, {command: C.tableDistributeCols, action: 'tableDistribute', payload: true}),
        sep(),
        command('tables.sort-ascending'),
        command('tables.sort-descending'),
        sep(),
        command('tables.pin-header-rows'),
        command('tables.unpin-header-rows'),
        sep('tableSep3'),
        sub('menuTableCellAlign', L.AlignText, [
          item('cellTop', L.AlignTop, {action: 'tableCellVAlign', payload: 'Top'}, V_ALIGN.Top),
          item('cellCenter', L.AlignMiddle, {action: 'tableCellVAlign', payload: 'Center'}, V_ALIGN.Center),
          item('cellBottom', L.AlignBottom, {action: 'tableCellVAlign', payload: 'Bottom'}, V_ALIGN.Bottom),
          sep(),
          hAlign('cellLeft', 1, L.AlignLeft),
          hAlign('cellHCenter', 2, L.AlignCenter),
          hAlign('cellRight', 0, L.AlignRight),
          hAlign('cellJust', 3, L.AlignJust),
        ], ICON.align),
        sub('menuTableDirection', L.directionText, [
          item('directH', L.directHText, {action: 'tableDirection', payload: 'LRTB'}, DIRECTION.horizontal),
          item('direct90', L.direct90Text, {action: 'tableDirection', payload: 'TBRL'}, DIRECTION.down),
          item('direct270', L.direct270Text, {action: 'tableDirection', payload: 'BTLR'}, DIRECTION.up),
        ], ICON.direction),
        sep('tableSep4'),
        item('menuTableInsertCaption', L.txtInsertCaption, {command: C.caption}),
        sep('tableSep5'),
        item('menuTableAdvanced', L.advancedTableText, {command: C.tableAdvanced}),
      ], ICON.table),
      sub('menuNumberingTable', L.bulletsText, listRows('Table'), ICON.list),
      fieldRows('Table'),
      sub('menuTableTOC', L.textTOC, [
        item('tocSettings', L.textSettings, {command: C.tocSettings}),
        item('tocAll', L.textUpdateAll, {command: C.tocUpdate}),
        item('tocPages', L.textUpdatePages, {command: C.tocUpdatePages}),
        ...tocEditRows(),
      ]),
      sub('menuTableControl', L.textContentControls, [
        item('menuTableRemoveControl', L.textRemoveControl, {action: 'removeControl'}, ICON.remove),
        item('menuTableControlSettings', L.textSettings, {command: C.controlSettings}),
      ]),
      item('menuTableRemoveForm', s.removeFormLabel ? L[s.removeFormLabel as keyof typeof L] : L.textRemove, {action: 'removeControl'}, ICON.remove),
      item('menuTableStretchContentControl', L.textStretchControl, {action: 'stretchControl'}),
      ...when(!!s.equation?.present, [equationGroup('menuTableEquation')]),
      group('menuParagraphInTable', message('Paragraph'), [
        item('menuParagraphAdvancedInTable', L.advancedParagraphText, {command: C.paragraphAdvanced}, ICON.paragraphSettings),
        sub('menuStyleInTable', L.styleText, styleRows, ICON.style),
      ], ICON.paragraph),
    ];
  };

  const textRows = (): (Row | null)[] => {
    const vAlign = (name: string, value: string, label: MessageDescriptor) => item(name, label, {action: 'paraVAlign', payload: value}, V_ALIGN[value]);
    const hAlign = (name: string, value: number, label: MessageDescriptor) => item(name, label, {action: 'paraAlign', payload: value}, H_ALIGN[value]);
    const misspelled = !hidden('menuSpellcheckParaSeparator');
    return [
      ...when(misspelled, [...spellVariants('paraSpell'), spellingGroup('Para', 'langParaMenu')]),
      sep(),
      item('menuParaCut', L.textCut, clipboard('cut'), ICON.cut, KEYS.cut),
      item('menuParaCopy', L.textCopy, clipboard('copy'), ICON.copy, KEYS.copy),
      item('menuParaPaste', L.textPaste, clipboard('paste'), ICON.paste, KEYS.paste),
      pastePlain('menuParaPaste'),
      item('menuParaDelete', message('Delete'), {action: 'deleteSelection'}, ICON.remove),
      whenEnabled(item('menuParaPrint', L.txtPrintSelection, {command: C.print, action: 'printSelection'}, ICON.print)),
      sep(),
      ...linkRows('Para'),
      item('menuAddCommentPara', L.addCommentText, {command: C.comment}, ICON.comment, KEYS.comment),
      item('menuParaReviewMode', message('Suggest edits'), {command: C.trackChanges, action: 'toggleReviewMode'}, ICON.review),
      sep(),
      ...acceptRejectRows('Para'),
      item('menuParaFollow', L.textFollow, {action: 'followMove'}),
      sub('menuParaNumbering', L.bulletsText, hidden('menuParaNumberingSeparator') ? [] : listRows('Para'), ICON.list),
      ...when(!!s.equation?.present, [equationGroup('menuParagraphEquation', 'menuEquationInsertCaption')]),
      fieldRows('Para'),
      group('menuParaTOC', L.textTOC, [
        item('menuParaTOCSettings', L.textSettings, {command: C.tocSettings}),
        ...when(!hidden('menuParaTOCRefresh'), [
          item('tocAll', L.textUpdateAll, {command: C.tocUpdate}),
          item('tocPages', L.textUpdatePages, {command: C.tocUpdatePages}),
        ]),
        ...when(!hidden('menuParaTOCSettings'), tocEditRows()),
      ]),
      group('menuParaControl', L.textContentControls, [
        item('menuParaRemoveControl', s.removeControlLabel ? L[s.removeControlLabel as keyof typeof L] : L.textRemoveControl, {action: 'removeControl'}, ICON.remove),
        item('menuParaControlSettings', L.textEditControls, {command: C.controlSettings}),
      ]),
      group('menuParagraph', message('Paragraph'), [
        item('menuParagraphBreakBefore', L.breakBeforeText, {action: 'breakBefore', payload: !r.menuParagraphBreakBefore?.c}, ICON.breakBefore),
        item('menuParagraphKeepLines', L.keepLinesText, {action: 'keepLines', payload: !r.menuParagraphKeepLines?.c}, ICON.keepLines),
        sep(),
        sub('menuParagraphVAlign', L.AlignText, [
          vAlign('paraTop', 'Top', L.AlignTop),
          vAlign('paraCenter', 'Center', L.AlignMiddle),
          vAlign('paraBottom', 'Bottom', L.AlignBottom),
          sep(),
          hAlign('paraLeft', 1, L.AlignLeft),
          hAlign('paraHCenter', 2, L.AlignCenter),
          hAlign('paraRight', 0, L.AlignRight),
          hAlign('paraJust', 3, L.AlignJust),
        ], ICON.align),
        sub('menuParagraphDirection', L.directionText, [
          item('paraDirectH', L.directHText, {action: 'paraDirection', payload: 'normal'}, DIRECTION.horizontal),
          item('paraDirect90', L.direct90Text, {action: 'paraDirection', payload: 'vert'}, DIRECTION.down),
          item('paraDirect270', L.direct270Text, {action: 'paraDirection', payload: 'vert270'}, DIRECTION.up),
        ], ICON.direction),
        sep(),
        item('menuParagraphAdvanced', L.advancedParagraphText, {command: C.paragraphAdvanced}, ICON.paragraphSettings),
        item('menuFrameAdvanced', L.advancedFrameText, {command: C.frameSettings}, ICON.settings),
        item('menuDropCapAdvanced', L.advancedDropCapText, {command: C.dropCapSettings}, ICON.dropCap),
        sep(),
        sub('menuStyle', L.styleText, styleRows, ICON.style),
      ], ICON.paragraph),
      sep(),
      item('menuParaClearFormatting', message('Clear formatting'), {command: 'clear-formatting'}, ICON.clear, KEYS.clear),
    ];
  };

  const viewRows = (): (Row | null)[] => [
    item('menuViewCut', L.textCut, clipboard('cut'), ICON.cut, KEYS.cut),
    item('menuViewCopy', L.textCopy, clipboard('copy'), ICON.copy, KEYS.copy),
    item('menuViewPaste', L.textPaste, clipboard('paste'), ICON.paste, KEYS.paste),
    item('menuViewUndo', L.textUndo, {command: 'undo', action: 'undo'}, ICON.undo),
    whenEnabled(item('menuViewPrint', L.txtPrintSelection, {command: C.print, action: 'printSelection'}, ICON.print)),
    sep('menuViewSignSeparator'),
    item('menuViewAddComment', L.addCommentText, {command: C.comment}, ICON.comment),
  ];

  const formsRows = (): (Row | null)[] => [
    item('menuPDFFormsUndo', L.textUndo, {command: 'undo', action: 'undo'}, ICON.undo),
    item('menuPDFFormsRedo', L.textRedo, {command: 'redo', action: 'redo'}, ICON.redo),
    sep(),
    item('menuPDFFormsClear', L.textClearField, {action: 'clearControl'}),
    sep(),
    item('menuPDFFormsCut', L.textCut, clipboard('cut'), ICON.cut, KEYS.cut),
    item('menuPDFFormsCopy', L.textCopy, clipboard('copy'), ICON.copy, KEYS.copy),
    item('menuPDFFormsPaste', L.textPaste, clipboard('paste'), ICON.paste, KEYS.paste),
  ];

  switch (s.menu) {
    case 'hdrftr':
      return tidy([
        item('editHeaderFooter', s.header ? L.editHeaderText : L.editFooterText, {action: 'gotoHeaderFooter', payload: {header: s.header, pageNum: s.pageNum}}),
      ]);
    case 'picture':
      return tidy(pictureRows());
    case 'table':
      return tidy(tableRows());
    case 'hl':
      return tidy(hlRows());
    case 'view':
      return tidy(viewRows());
    case 'viewPdf':
      return tidy([item('menuPDFViewCopy', L.textCopy, clipboard('copy'), ICON.copy, KEYS.copy)]);
    case 'forms':
      return tidy(formsRows());
    default:
      return tidy(textRows());
  }
}
