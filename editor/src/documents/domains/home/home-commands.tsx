import React from 'react';
import {message, MessageDescriptor} from '../../../i18n';
import {
  BulletListIcon,
  CopyIcon,
  DropCapIcon,
  GlobeIcon,
  MinusIcon,
  NumberedListIcon,
  PaintRollerIcon,
  ParagraphSettingsIcon,
  PasteIcon,
  PilcrowIcon,
  PlusIcon,
  ScissorsIcon,
  SelectAllIcon,
  SettingsIcon,
  SpacingAfterIcon,
  SpacingBeforeIcon,
  SubscriptIcon,
  SuperscriptIcon,
  TextDirectionLtrIcon,
  TextDirectionRtlIcon,
} from '@drime-docs/icons';
import {useEngineValue} from '../../../engine/engine-context';
import type {CommandContext, OfficeCommand} from '../../../commands/command';
import {lazyModule} from '../../../shell/deferred';
import {
  dropCapLocked,
  HomeState,
  lineSpaceLocked,
  listLocked,
  paintLocked,
  PARA_MARKS_KEY,
  pasteLocked,
  readHomeState,
  scriptLocked,
  stylesLocked,
  textLocked,
  useHomeState,
} from './home-state';
import {runClipboard} from './clipboard-dialogs';
import {PARAGRAPH_STYLE_COMMANDS} from './paragraph-styles';
import type {ListKind} from './list-controls';

const paragraphDialog = lazyModule(() => import('./paragraph-dialog'));
const dropCapDialog = lazyModule(() => import('./drop-cap-dialog'));
const listSettingsDialog = lazyModule(() => import('./list-settings-dialog'));
const languageDialog = lazyModule(() => import('./language-dialog'));
const createStyleDialog = lazyModule(() => import('./create-style-dialog'));

export function preloadHomeDialogs() {
  [paragraphDialog, dropCapDialog, listSettingsDialog, languageDialog, createStyleDialog].forEach(dialog => dialog.preload());
}

const unlocked = (lock: (state: HomeState) => boolean) =>
  function useUnlockedState() {
    return {enabled: !useHomeState(lock)};
  };

const BASELINE = 0;
const SUBSCRIPT = 1;
const SUPERSCRIPT = 2;

function script(id: string, label: MessageDescriptor, value: number, icon: React.ReactNode, key: string, upstream: string): OfficeCommand {
  return {
    id,
    label,
    icon,
    edits: true,
    upstream,
    shortcut: {key, mod: true},
    useCommandState: () => ({
      checked: useEngineValue('asc_onVerticalAlign', args => args[0] === value, false),
      enabled: !useHomeState(scriptLocked),
    }),
    run: ({engine, call}) => {
      const current = engine.store.get('asc_onVerticalAlign')?.[0];
      void call('put_TextPrBaseline', current === value ? BASELINE : value);
    },
  };
}

function textCase(id: string, label: MessageDescriptor, value: number): OfficeCommand {
  return {id, label, edits: true, upstream: 'Toolbar.onChangeCase', useCommandState: unlocked(textLocked), run: ({call}) => void call('asc_ChangeTextCase', value)};
}

function clipboard(id: string, label: MessageDescriptor, type: 'cut' | 'copy' | 'paste', icon: React.ReactNode, key: string, useCommandState: OfficeCommand['useCommandState'], edits: boolean): OfficeCommand {
  return {id, label, icon, edits, upstream: 'Toolbar.onCopyPaste', shortcut: {key, mod: true}, useCommandState, run: ({engine}: CommandContext) => runClipboard(engine, type)};
}

const useCanCopyCut = () => useEngineValue('asc_onCanCopyCut', args => !!args[0], false);

const cutLocked = (s: HomeState) => pasteLocked(s) || s.imageLocked;

function dropCap(id: string, label: MessageDescriptor, value: number): OfficeCommand {
  return {
    id,
    label,
    edits: true,
    upstream: 'Toolbar.onDropCapSelect',
    useCommandState: () => {
      const state = useHomeState(s => s.dropCap);
      const locked = useHomeState(dropCapLocked);
      return {checked: state.value === value, enabled: state.enabled && !locked};
    },
    run: ({engine}) => engine.client.host('homeDropCapSet', value),
  };
}

function keepFlag(id: string, label: MessageDescriptor, flag: 'keepNext' | 'keepLines' | 'widowControl'): OfficeCommand {
  return {
    id,
    label,
    edits: true,
    upstream: 'ParagraphSettings.openAdvancedSettings',
    useCommandState: () => ({checked: useHomeState(s => s[flag]), enabled: !useHomeState(lineSpaceLocked)}),
    run: ({engine}) => engine.client.host('homeParagraphFlag', flag, !readHomeState(engine)[flag]),
  };
}

function listSettings(kind: ListKind): OfficeCommand {
  return {
    id: `home.list-settings-${kind}`,
    label: message('List settings'),
    icon: <SettingsIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onMarkerSettingsClick',
    useCommandState: unlocked(listLocked),
    run: async ({engine}) => (await listSettingsDialog()).openListSettings(engine, kind),
  };
}

export const HOME_COMMANDS: OfficeCommand[] = [
  clipboard('home.cut', message('Cut'), 'cut', <ScissorsIcon size="sm" />, 'X', () => {
    const canCut = useCanCopyCut();
    const locked = useHomeState(cutLocked);
    return {enabled: canCut && !locked};
  }, true),
  clipboard('home.copy', message('Copy'), 'copy', <CopyIcon size="sm" />, 'C', () => {
    const canCopy = useCanCopyCut();
    const ready = useHomeState(s => s.ready && !s.previewReview && !s.lostConnect);
    return {enabled: canCopy && ready};
  }, false),
  clipboard('home.paste', message('Paste'), 'paste', <PasteIcon size="sm" />, 'V', unlocked(pasteLocked), true),
  {
    id: 'home.select-all',
    label: message('Select all'),
    icon: <SelectAllIcon size="sm" />,
    shortcut: {key: 'A', mod: true},
    upstream: 'Toolbar.onSelectAll',
    run: ({call}) => void call('asc_EditSelectAll'),
  },
  script('home.superscript', message('Superscript'), SUPERSCRIPT, <SuperscriptIcon size="sm" />, '.', 'Toolbar.onSuperscript'),
  script('home.subscript', message('Subscript'), SUBSCRIPT, <SubscriptIcon size="sm" />, ',', 'Toolbar.onSubscript'),
  {
    id: 'home.font-size-increase',
    label: message('Increase font size'),
    icon: <PlusIcon size="sm" />,
    edits: true,
    shortcut: {key: ']', mod: true},
    upstream: 'Toolbar.onIncrease',
    useCommandState: unlocked(textLocked),
    run: ({call}) => void call('FontSizeIn'),
  },
  {
    id: 'home.font-size-decrease',
    label: message('Decrease font size'),
    icon: <MinusIcon size="sm" />,
    edits: true,
    shortcut: {key: '[', mod: true},
    upstream: 'Toolbar.onDecrease',
    useCommandState: unlocked(textLocked),
    run: ({call}) => void call('FontSizeOut'),
  },
  textCase('home.case-sentence', message('Sentence case.'), 0),
  textCase('home.case-lower', message('lowercase'), 1),
  textCase('home.case-upper', message('UPPERCASE'), 2),
  textCase('home.case-capitalize', message('Capitalize Each Word'), 3),
  textCase('home.case-toggle', message('tOGGLE cASE'), 4),
  {
    id: 'home.line-spacing-options',
    label: message('Custom spacing'),
    edits: true,
    upstream: 'Toolbar.onLineSpaceClick',
    useCommandState: unlocked(lineSpaceLocked),
    run: async ({engine}) => (await paragraphDialog()).openParagraphDialog(engine, 'indents'),
  },
  {
    id: 'home.space-before',
    label: message('Add space before paragraph'),
    icon: <SpacingBeforeIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onLineSpaceClick',
    useCommandState: () => {
      const have = useHomeState(s => s.haveSpaceBefore);
      return {enabled: !useHomeState(lineSpaceLocked), label: have ? message('Remove space before paragraph') : message('Add space before paragraph')};
    },
    run: ({engine}) => engine.client.host('homeSpaceToggle', 'before'),
  },
  {
    id: 'home.space-after',
    label: message('Add space after paragraph'),
    icon: <SpacingAfterIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onLineSpaceClick',
    useCommandState: () => {
      const have = useHomeState(s => s.haveSpaceAfter);
      return {enabled: !useHomeState(lineSpaceLocked), label: have ? message('Remove space after paragraph') : message('Add space after paragraph')};
    },
    run: ({engine}) => engine.client.host('homeSpaceToggle', 'after'),
  },
  keepFlag('home.keep-next', message('Keep with next'), 'keepNext'),
  keepFlag('home.keep-lines', message('Keep lines together'), 'keepLines'),
  keepFlag('home.widow-control', message('Prevent single lines'), 'widowControl'),
  {
    id: 'home.horizontal-line',
    label: message('Horizontal line'),
    icon: <MinusIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onInsertHorizontalLine',
    useCommandState: unlocked(textLocked),
    run: ({engine}) => engine.client.host('homeHorizontalLine'),
  },
  ...PARAGRAPH_STYLE_COMMANDS,
  {
    id: 'home.bullets',
    label: message('Bullets'),
    icon: <BulletListIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onMarkers',
    useCommandState: () => ({checked: useHomeState(s => s.bulletsPressed), enabled: !useHomeState(listLocked)}),
    run: ({engine}) => engine.client.host('homeListSelect', readHomeState(engine).bulletsPressed ? '{"Type":"remove"}' : '{"Type":"bullet"}'),
  },
  {
    id: 'home.numbering',
    label: message('Numbering'),
    icon: <NumberedListIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onNumbers',
    useCommandState: () => ({checked: useHomeState(s => s.numbersPressed), enabled: !useHomeState(listLocked)}),
    run: ({engine}) => engine.client.host('homeListSelect', readHomeState(engine).numbersPressed ? '{"Type":"remove"}' : '{"Type":"number"}'),
  },
  listSettings(0),
  listSettings(1),
  listSettings(2),
  {
    id: 'home.paint-format',
    label: message('Copy formatting'),
    icon: <PaintRollerIcon size="sm" />,
    edits: true,
    shortcut: {key: 'C', mod: true, alt: true},
    upstream: 'Toolbar.onCopyStyleToggle',
    useCommandState: () => ({checked: useEngineValue('asc_onPaintFormatChanged', args => !!args[0], false), enabled: !useHomeState(paintLocked)}),
    run: ({engine, call}) => {
      const next = engine.store.get('asc_onPaintFormatChanged')?.[0] ? 0 : 1;
      void call('SetPaintFormat', next);
      engine.store.set('asc_onPaintFormatChanged', next);
    },
  },
  {
    id: 'home.non-printing',
    label: message('Non-printing characters'),
    icon: <PilcrowIcon size="sm" />,
    shortcut: {key: '8', mod: true, shift: true},
    upstream: 'Toolbar.onNonPrintingToggle',
    useCommandState: () => ({checked: useEngineValue('asc_onShowParaMarks', args => !!args[0], false), enabled: useHomeState(s => s.ready && !s.previewReview && !s.lostConnect && !s.docLockForms)}),
    run: ({engine, call}) => {
      const next = !engine.store.get('asc_onShowParaMarks')?.[0];
      try {
        localStorage.setItem(PARA_MARKS_KEY, next ? '1' : '0');
      } catch {}
      void call('put_ShowParaMarks', next);
      engine.store.set('asc_onShowParaMarks', next);
    },
  },
  {
    id: 'home.ltr',
    label: message('Left-to-right'),
    icon: <TextDirectionLtrIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onTextDirClick',
    useCommandState: () => ({checked: !useHomeState(s => s.rtl), enabled: !useHomeState(lineSpaceLocked)}),
    run: ({call}) => void call('asc_setRtlTextDirection', false),
  },
  {
    id: 'home.rtl',
    label: message('Right-to-left'),
    icon: <TextDirectionRtlIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onTextDirClick',
    useCommandState: () => ({checked: useHomeState(s => s.rtl), enabled: !useHomeState(lineSpaceLocked)}),
    run: ({call}) => void call('asc_setRtlTextDirection', true),
  },
  {
    id: 'home.language',
    label: message('Language'),
    icon: <GlobeIcon size="sm" />,
    edits: true,
    upstream: 'Statusbar.setLanguage',
    useCommandState: unlocked(textLocked),
    run: async ({engine}) => (await languageDialog()).openLanguageDialog(engine),
  },
  {
    id: 'home.paragraph-settings',
    label: message('Paragraph settings'),
    icon: <ParagraphSettingsIcon size="sm" />,
    edits: true,
    upstream: 'ParagraphSettings.openAdvancedSettings',
    useCommandState: unlocked(lineSpaceLocked),
    run: async ({engine}) => (await paragraphDialog()).openParagraphDialog(engine),
  },
  dropCap('home.drop-cap-none', message('None'), 0),
  dropCap('home.drop-cap-text', message('In text'), 1),
  dropCap('home.drop-cap-margin', message('In margin'), 2),
  {
    id: 'home.dropcap-settings',
    label: message('Drop cap settings'),
    icon: <DropCapIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onDropCapAdvancedClick',
    useCommandState: () => {
      const advancedDisabled = useHomeState(s => s.dropCap.advancedDisabled);
      const locked = useHomeState(dropCapLocked);
      return {enabled: !advancedDisabled && !locked};
    },
    run: async ({engine}) => (await dropCapDialog()).openDropCapDialog(engine, false),
  },
  {
    id: 'home.frame-settings',
    label: message('Frame settings'),
    edits: true,
    upstream: 'Toolbar.onDropCapAdvancedClick',
    useCommandState: unlocked(lineSpaceLocked),
    run: async ({engine}) => (await dropCapDialog()).openDropCapDialog(engine, true),
  },
  {
    id: 'home.style-save',
    label: message('New style from selection'),
    edits: true,
    upstream: 'Toolbar.onMenuSaveStyle',
    useCommandState: () => {
      const locked = useHomeState(stylesLocked);
      const inPara = useHomeState(s => s.inPara);
      return {enabled: !locked && inPara};
    },
    run: async ({engine}) => (await createStyleDialog()).openCreateStyleDialog(engine),
  },
  {
    id: 'home.style-update',
    label: message('Update style to match selection'),
    edits: true,
    upstream: 'Toolbar.onUpdateStyle',
    useCommandState: () => {
      const current = useEngineValue('asc_onParaStyleName', args => !!args[0], false);
      const locked = useHomeState(stylesLocked);
      const inPara = useHomeState(s => s.inPara);
      return {enabled: current && !locked && inPara};
    },
    run: ({engine}) => {
      const name = engine.store.get('asc_onParaStyleName')?.[0];
      if (name) return engine.client.host('homeStyleUpdate', name);
    },
  },
];
