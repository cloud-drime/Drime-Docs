import React from 'react';
import {
  BookmarkIcon,
  CalendarIcon,
  CaptionLineIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  CopyLineIcon,
  CrossReferenceLineIcon,
  DeleteIcon,
  EndnoteLineIcon,
  FootnoteLineIcon,
  LinkIcon,
  PaperPlusIcon,
  PencilLineIcon,
  PictureIcon,
  PlusIcon,
  RefreshLineIcon,
  ScanIcon,
  SettingsIcon,
  SwapIcon,
  TableOfContentsLineIcon,
  TickSquareIcon,
  TwoUsersIcon,
} from '@drime-docs/icons';
import {message, MessageDescriptor} from '../../../i18n';
import {toast} from '../../../ui';
import type {CommandContext, CommandState, OfficeCommand} from '../../../commands/command';
import {useEditorMode} from '../../../commands/command-context';
import {type EngineHandle, useEngineValue} from '../../../engine/engine-context';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {lazyModule} from '../../../shell/deferred';
import {FormRole, PlainControl, RefsState, SdtLock, TocPreset, US_ENGLISH} from './asc';
import type {LinkInfo} from './dialogs/hyperlink-dialog';
import type {TocKind, TocSettingsData} from './dialogs/toc-settings-dialog';

const bookmarksDialog = lazyModule(() => import('./dialogs/bookmarks-dialog'));
const captionDialog = lazyModule(() => import('./dialogs/caption-dialog'));
const controlSettingsDialog = lazyModule(() => import('./dialogs/control-settings-dialog'));
const crossReferenceDialog = lazyModule(() => import('./dialogs/cross-reference-dialog'));
const dateTimeDialog = lazyModule(() => import('./dialogs/date-time-dialog'));
const hyperlinkDialog = lazyModule(() => import('./dialogs/hyperlink-dialog'));
const notesDialogs = lazyModule(() => import('./dialogs/notes-dialogs'));
const rolesDialogs = lazyModule(() => import('./dialogs/roles-dialogs'));
const tocSettingsDialog = lazyModule(() => import('./dialogs/toc-settings-dialog'));

export function preloadReferenceDialogs() {
  [bookmarksDialog, captionDialog, controlSettingsDialog, crossReferenceDialog, dateTimeDialog, hyperlinkDialog, notesDialogs, rolesDialogs, tocSettingsDialog].forEach(dialog => dialog.preload());
}

const STATE_EVENT = 'docs:refs:state';
const FORM_PREVIEW_EVENT = 'docs:refs:form-preview';
export const FORM_ROLE_EVENT = 'docs:refs:form-role';

const stateOf = (engine: EngineHandle) => engine.store.get(STATE_EVENT)?.[0] as RefsState | undefined;

const gated = (locked: (state: RefsState) => boolean) => (): CommandState => ({
  enabled: useEngineValue(
    STATE_EVENT,
    args => {
      const state = args[0] as RefsState | undefined;
      return !!state && !locked(state);
    },
    false,
  ),
});

const docLock = ({protection: p}: RefsState) => !!p && (p.readOnly || p.forms || p.comments);

const tocLock = (s: RefsState) => s.inHeader || s.richEditLock || s.plainEditLock || s.richDelLock || s.plainDelLock || docLock(s);
const tofUpdateLock = (s: RefsState) => s.paragraphLocked || tocLock(s) || s.cantUpdateTOF;
const notesLock = (s: RefsState) =>
  s.paragraphLocked || s.inEquation || s.inImage || s.inHeader || s.controlPlain || s.richEditLock || s.plainEditLock || docLock(s);
const linkLock = (s: RefsState) => s.paragraphLocked || s.headerLocked || s.imageLocked || !s.canAddHyperlink || docLock(s);
const bookmarkLock = (s: RefsState) => s.paragraphLocked || s.inHeader || s.headerLocked || s.controlPlain || docLock(s);
const captionLock = (s: RefsState) => s.inHeader || docLock(s);
const crossRefLock = (s: RefsState) =>
  s.paragraphLocked || s.headerLocked || s.controlPlain || s.richEditLock || s.plainEditLock || s.contentLocked || docLock(s);
const addTextLock = (s: RefsState) => (s.inImage && !s.inImageInline && !s.inPara) || s.inHeader || s.inFootnote || s.inEndnote || docLock(s);
const paragraphBase = (s: RefsState) => s.paragraphLocked || s.headerLocked || docLock(s);
const controlInsertLock = (s: RefsState) => paragraphBase(s) || s.controlPlain || s.contentLocked;
const controlRemoveLock = (s: RefsState) =>
  paragraphBase(s) || !s.inControl || s.lockType === SdtLock.SdtContentLocked || s.lockType === SdtLock.SdtLocked || s.isForm;
const controlSettingsLock = (s: RefsState) => paragraphBase(s) || !s.inControl || s.isForm;
const noLink = (s: RefsState) => !s.hyperlink;

function command(
  id: string,
  label: MessageDescriptor,
  upstream: string,
  glyph: React.ReactNode,
  run: OfficeCommand['run'],
  locked?: (state: RefsState) => boolean,
): OfficeCommand {
  return {id: `references.${id}`, label, upstream, icon: glyph, edits: true, useCommandState: locked ? gated(locked) : undefined, run};
}

const host = <T,>({engine}: CommandContext, method: string, ...args: unknown[]) => engine.client.host<T>(method, ...args);

async function openHyperlinkDialog(context: CommandContext) {
  const info = await host<LinkInfo | null>(context, 'refsLinkInfo');
  if (info) await openEngineDialog(context.engine, (await hyperlinkDialog()).HyperlinkDialog, {info});
  else toast.danger(message('A link cannot be added to this selection'));
}

async function openTocSettings({engine}: CommandContext, kind: TocKind, current?: boolean) {
  const data = await engine.client.host<TocSettingsData>('refsTocSettings', kind, current);
  await openEngineDialog(engine, (await tocSettingsDialog()).TocSettingsDialog, {kind, data});
}

async function openNoteSettings({engine, call}: CommandContext) {
  const [inEnd, inFoot, sections, footnote, endnote] = await Promise.all([
    call<boolean>('asc_IsCursorInEndnote'),
    call<boolean>('asc_IsCursorInFootnote'),
    call<number>('asc_GetSectionsCount'),
    call<Record<string, number>>('asc_GetFootnoteProps'),
    call<Record<string, number>>('asc_GetEndnoteProps'),
  ]);
  const {lastNoteTypeWasEndnote, NoteSettingsDialog} = await notesDialogs();
  await openEngineDialog(engine, NoteSettingsDialog, {
    isEndNote: inEnd || inFoot ? !!inEnd : lastNoteTypeWasEndnote(),
    hasSections: sections > 1,
    footnote: footnote ?? {},
    endnote: endnote ?? {},
  });
}

const documentLanguage = (engine: EngineHandle) => (engine.store.get('asc_onTextLanguage')?.[0] as number | undefined) || US_ENGLISH;

async function openControlSettings({engine}: CommandContext) {
  const control = await engine.client.host<PlainControl | null>('refsControlGet');
  if (control) await openEngineDialog(engine, (await controlSettingsDialog()).ControlSettingsDialog, {control, lang: documentLanguage(engine)});
}

async function saveFormAsPdf({engine}: CommandContext) {
  const roles = await engine.client.host<FormRole[]>('refsRoles');
  const confirmed = await openEngineDialog(engine, (await rolesDialogs()).SaveFormDialog, {roles: roles ?? []});
  if (confirmed) await engine.client.host('refsFormSavePdf');
}

function setFormPreview(engine: EngineHandle, on: boolean, role: string | undefined) {
  void engine.client.host('refsFormPreview', on, role);
  engine.store.set(FORM_PREVIEW_EVENT, on ? {role: role ?? ''} : null);
  engine.store.set('docs:mode', on ? 'view' : 'edit');
}

function useFormPreviewState(): CommandState {
  const on = useEngineValue(FORM_PREVIEW_EVENT, args => !!args[0], false);
  const mode = useEditorMode();
  return {checked: on, enabled: on || mode === 'edit'};
}

const CONTROL_KINDS: [string, MessageDescriptor][] = [
  ['plain', message('Plain text')],
  ['rich', message('Rich text')],
  ['picture', message('Picture')],
  ['combobox', message('Combo box')],
  ['dropdown', message('Dropdown list')],
  ['date', message('Date')],
  ['checkbox', message('Checkbox')],
];

interface FormKind {
  id: string;
  label: MessageDescriptor;
  kind: string;
  options?: Record<string, unknown>;
}

const FORM_KINDS: FormKind[] = [
  {id: 'text-inline', label: message('Inline text field'), kind: 'text', options: {fixed: false}},
  {id: 'text-fixed', label: message('Fixed text field'), kind: 'text', options: {fixed: true}},
  {id: 'combobox', label: message('Combo box'), kind: 'combobox'},
  {id: 'dropdown', label: message('Dropdown'), kind: 'dropdown'},
  {id: 'checkbox', label: message('Checkbox'), kind: 'checkbox'},
  {id: 'radiobox', label: message('Radio button'), kind: 'radiobox', options: {group: 'Group'}},
  {id: 'picture', label: message('Image'), kind: 'picture'},
  {id: 'signature', label: message('Signature field'), kind: 'signature'},
  {id: 'email', label: message('Email address'), kind: 'text', options: {reg: '\\S+@\\S+\\.\\S+', placeholder: 'user_name@example.com'}},
  {id: 'phone', label: message('Phone number'), kind: 'text', options: {mask: '(999)999-9999', placeholder: '(999)999-9999'}},
  {id: 'datetime', label: message('Date and time'), kind: 'datetime'},
  {id: 'zip', label: message('Zip code'), kind: 'text', options: {mask: '99999-9999', placeholder: '99999-9999'}},
  {id: 'credit', label: message('Credit card'), kind: 'text', options: {mask: '9999-9999-9999-9999', placeholder: '9999-9999-9999-9999'}},
  {id: 'complex', label: message('Complex field'), kind: 'complex'},
];

export const CONTROL_MENU_IDS = CONTROL_KINDS.map(([kind]) => `references.control-${kind}`);
export const FORM_MENU_IDS = FORM_KINDS.map(form => `references.form-${form.id}`);

export const REFERENCES_COMMANDS: OfficeCommand[] = [
  {
    ...command('hyperlink', message('Link'), 'Links.onHyperlinkClick', <LinkIcon size="sm" />, openHyperlinkDialog, linkLock),
    shortcut: {key: 'K', mod: true},
  },
  command('hyperlink-edit', message('Edit link'), 'DocumentHolder.editHyperlink', <PencilLineIcon size="sm" />, openHyperlinkDialog, noLink),
  command('hyperlink-remove', message('Remove link'), 'DocumentHolder.onRemoveHyperlink', <DeleteIcon size="sm" />, context => void host(context, 'refsLinkRemove'), noLink),
  command(
    'hyperlink-copy',
    message('Copy link'),
    'DocumentHolder.onCopyHyperlink',
    <CopyLineIcon size="sm" />,
    async ({engine}) => {
      const url = stateOf(engine)?.hyperlink?.value;
      if (!url) return;
      await navigator.clipboard.writeText(url);
      toast(message('Link copied'));
    },
    noLink,
  ),

  command('toc-insert', message('Insert table of contents'), 'Links.onTableContents', <TableOfContentsLineIcon size="sm" />, (context, preset?: TocPreset) => void host(context, 'refsTocPreset', preset ?? 'dots'), tocLock),
  command('toc-settings', message('Table of contents settings'), 'Links.onTableContents', <SettingsIcon size="sm" />, (context, current?: boolean) => void openTocSettings(context, 'toc', current), tocLock),
  command('toc-remove', message('Remove table of contents'), 'Links.onTableContents', <DeleteIcon size="sm" />, (context, current?: boolean) => void host(context, 'refsTocRemove', current), tocLock),
  command('toc-update', message('Update entire table'), 'Links.onTableContentsUpdate', <RefreshLineIcon size="sm" />, (context, current?: boolean) => void host(context, 'refsTocUpdate', false, current)),
  command('toc-update-pages', message('Update page numbers only'), 'Links.onTableContentsUpdate', <RefreshLineIcon size="sm" />, (context, current?: boolean) => void host(context, 'refsTocUpdate', true, current)),
  command('toc-add-heading', message('Add a heading'), 'Links.onTableContentsUpdate', <PlusIcon size="sm" />, context => void host(context, 'refsTocAddHeading'), tocLock),
  command('toc-all-levels', message('Include all levels'), 'Links.onTableContentsUpdate', <TableOfContentsLineIcon size="sm" />, context => void host(context, 'refsTocAllLevels'), tocLock),
  command('toc-add-text', message('Add to table of contents'), 'Links.onAddText', <PaperPlusIcon size="sm" />, ({call}, level?: number) => void call('asc_AddParagraphToTOC', level ?? -1), addTextLock),
  command('tof', message('Table of figures'), 'Links.onTableFigures', <PictureIcon size="sm" />, context => void openTocSettings(context, 'tof'), tocLock),
  command('tof-update', message('Update table of figures'), 'Links.onTableFiguresUpdate', <RefreshLineIcon size="sm" />, ({call}) => void call('asc_UpdateTablesOfFigures'), tofUpdateLock),

  command('footnote', message('Insert footnote'), 'Links.onNotesClick', <FootnoteLineIcon size="sm" />, ({call}) => void call('asc_AddFootnote'), notesLock),
  command('endnote', message('Insert endnote'), 'Links.onNotesClick', <EndnoteLineIcon size="sm" />, ({call}) => void call('asc_AddEndnote'), notesLock),
  command('footnote-prev', message('Previous footnote'), 'Links.onNotesClick', <ChevronUpIcon size="sm" />, ({call}) => void call('asc_GotoFootnote', false)),
  command('footnote-next', message('Next footnote'), 'Links.onNotesClick', <ChevronDownIcon size="sm" />, ({call}) => void call('asc_GotoFootnote', true)),
  command('endnote-prev', message('Previous endnote'), 'Links.onNotesClick', <ChevronUpIcon size="sm" />, ({call}) => void call('asc_GotoEndnote', false)),
  command('endnote-next', message('Next endnote'), 'Links.onNotesClick', <ChevronDownIcon size="sm" />, ({call}) => void call('asc_GotoEndnote', true)),
  command('notes-delete', message('Delete all notes'), 'Links.onNotesClick', <DeleteIcon size="sm" />, async ({engine}) => void openEngineDialog(engine, (await notesDialogs()).NotesRemoveDialog, {}), notesLock),
  command('notes-to-endnotes', message('Convert all footnotes to endnotes'), 'Links.onNotesClick', <SwapIcon size="sm" />, ({call}) => void call('asc_ConvertFootnoteType', false, true, false), notesLock),
  command('notes-to-footnotes', message('Convert all endnotes to footnotes'), 'Links.onNotesClick', <SwapIcon size="sm" />, ({call}) => void call('asc_ConvertFootnoteType', false, false, true), notesLock),
  command('notes-swap', message('Swap footnotes and endnotes'), 'Links.onNotesClick', <SwapIcon size="sm" />, ({call}) => void call('asc_ConvertFootnoteType', false, true, true), notesLock),
  command('notes-settings', message('Notes settings'), 'Links.onNotesClick', <SettingsIcon size="sm" />, context => void openNoteSettings(context), notesLock),

  command('bookmarks', message('Bookmark'), 'Links.onBookmarksClick', <BookmarkIcon size="sm" />, async ({engine}) => void openEngineDialog(engine, (await bookmarksDialog()).BookmarksDialog, {}), bookmarkLock),
  command(
    'caption',
    message('Caption'),
    'Links.onCaptionClick',
    <CaptionLineIcon size="sm" />,
    async ({engine}) => void openEngineDialog(engine, (await captionDialog()).CaptionDialog, {objectType: stateOf(engine)?.objectType ?? null}),
    captionLock,
  ),
  command('crossref', message('Cross-reference'), 'Links.onCrossRefClick', <CrossReferenceLineIcon size="sm" />, async ({engine}) => void openEngineDialog(engine, (await crossReferenceDialog()).CrossReferenceDialog, {}), crossRefLock),
  command('datetime', message('Date and time'), 'Toolbar.onInsDateTimeClick', <CalendarIcon size="sm" />, async ({engine}) => void openEngineDialog(engine, (await dateTimeDialog()).DateTimeDialog, {lang: documentLanguage(engine)}), paragraphBase),

  ...CONTROL_KINDS.map(([kind, label]) =>
    command(`control-${kind}`, label, 'Toolbar.onControlsSelect', <ScanIcon size="sm" />, context => void host(context, 'refsControlAdd', kind), controlInsertLock),
  ),
  command('control-remove', message('Remove content control'), 'Toolbar.onControlsSelect', <DeleteIcon size="sm" />, context => void host(context, 'refsControlRemoveWrapper'), controlRemoveLock),
  command('control-settings', message('Control settings'), 'Toolbar.onControlsSelect', <SettingsIcon size="sm" />, context => void openControlSettings(context), controlSettingsLock),
  {
    id: 'references.control-no-highlight',
    label: message('No highlighting'),
    upstream: 'Toolbar.onNoControlsColor',
    edits: true,
    useCommandState: () => ({checked: useEngineValue('docs:refs:sdt-global', args => !(args[0] as {show: boolean} | undefined)?.show, false)}),
    run: ({engine}) => {
      const global = engine.store.get('docs:refs:sdt-global')?.[0] as {show: boolean} | undefined;
      void engine.client.host('refsHighlight', !global?.show, [220, 220, 220]);
    },
  },

  ...FORM_KINDS.map(form =>
    command(`form-${form.id}`, form.label, 'FormsTab.onControlsSelect', <TickSquareIcon size="sm" />, context => void host(context, 'refsFormInsert', form.kind, form.options ?? {}), paragraphBase),
  ),
  command('form-roles', message('Manage roles'), 'FormsTab.onManagerClick', <TwoUsersIcon size="sm" />, async ({engine}) => void openEngineDialog(engine, (await rolesDialogs()).RolesManagerDialog, {}), docLock),
  {
    ...command('form-settings', message('Form settings'), 'RightMenu.onRightMenuClick', <SettingsIcon size="sm" />, ({open}) => open('panel:form')),
    edits: false,
  },
  {
    id: 'references.form-preview',
    label: message('Fill form'),
    upstream: 'FormsTab.onPreviewClick',
    icon: <TickSquareIcon size="sm" />,
    useCommandState: useFormPreviewState,
    run: ({engine}, role?: string) => {
      const previewing = !!engine.store.get(FORM_PREVIEW_EVENT)?.[0];
      setFormPreview(engine, role !== undefined ? true : !previewing, role);
    },
  },
  {
    id: 'references.form-prev',
    label: message('Previous field'),
    upstream: 'FormsTab.onGoTo',
    icon: <ChevronLeftIcon size="sm" />,
    useCommandState: () => ({enabled: useEngineValue(FORM_PREVIEW_EVENT, args => !!args[0], false)}),
    run: ({call}) => void call('asc_MoveToFillingForm', false),
  },
  {
    id: 'references.form-next',
    label: message('Next field'),
    upstream: 'FormsTab.onGoTo',
    icon: <ChevronRightIcon size="sm" />,
    useCommandState: () => ({enabled: useEngineValue(FORM_PREVIEW_EVENT, args => !!args[0], false)}),
    run: ({call}) => void call('asc_MoveToFillingForm', true),
  },
  {
    id: 'references.form-clear',
    label: message('Clear fields'),
    upstream: 'FormsTab.onClearClick',
    icon: <DeleteIcon size="sm" />,
    useCommandState: () => ({enabled: useEngineValue(FORM_PREVIEW_EVENT, args => !!args[0], false)}),
    run: ({call}) => void call('asc_ClearAllSpecialForms'),
  },
  command('form-save-pdf', message('Save as PDF'), 'FormsTab.onSaveFormClick', <TickSquareIcon size="sm" />, context => void saveFormAsPdf(context)),
];
