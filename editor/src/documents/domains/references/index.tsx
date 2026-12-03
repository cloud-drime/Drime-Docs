import {message} from '../../../i18n';
import {cmd, MenuNode, sep} from '../../../commands/command';
import {useCommand} from '../../../commands/command-context';
import {deferred, lazyComponent} from '../../../shell/deferred';
import type {DocsDomain} from '../domain';
import {CONTROL_MENU_IDS, FORM_MENU_IDS, preloadReferenceDialogs, REFERENCES_COMMANDS} from './commands';
import {ConvertIcon, FootnoteLineIcon, FormsIcon, LinkIcon, PaperPlusIcon, ScanIcon, TableOfContentsLineIcon, TwoUsersIcon} from '@drime-docs/icons';
import {HighlightColorRow, RoleRows, TocLevelRows} from './menu-rows';

export {ReferencesOverlay} from './overlay';

const TocStyleTiles = deferred(() => import('./toc-tiles').then(module => module.TocStyleTiles), () => <div style={{width: 264, height: 96}} />);

const FormSettingsPanel = lazyComponent(() => import('./form-settings-panel').then(module => module.FormSettingsPanel));

const useTocInsertable = () => useCommand('references.toc-insert').enabled;
const useTocLevelEditable = () => useCommand('references.toc-add-text').enabled;

const TOC_SUBMENU: MenuNode = {
  type: 'submenu',
  id: 'references.menu-toc',
  label: message('Table of contents'),
  icon: <TableOfContentsLineIcon size="sm" />,
  edits: true,
  useEnabled: useTocInsertable,
  items: [{type: 'custom', id: 'references.toc-tiles', render: close => <TocStyleTiles close={close} />}],
};

const TOC_LEVEL_SUBMENU: MenuNode = {
  type: 'submenu',
  id: 'references.menu-toc-level',
  label: message('Add to table of contents'),
  icon: <PaperPlusIcon size="sm" />,
  edits: true,
  useEnabled: useTocLevelEditable,
  items: [{type: 'custom', id: 'references.toc-levels', render: close => <TocLevelRows close={close} />}],
};

const NOTES_SUBMENU: MenuNode = {
  type: 'submenu',
  id: 'references.menu-notes',
  label: message('Footnotes and endnotes'),
  icon: <FootnoteLineIcon size="sm" />,
  edits: true,
  items: [
    cmd('references.footnote'),
    cmd('references.endnote'),
    sep,
    cmd('references.footnote-prev'),
    cmd('references.footnote-next'),
    cmd('references.endnote-prev'),
    cmd('references.endnote-next'),
    sep,
    cmd('references.notes-delete'),
    {
      type: 'submenu',
      id: 'references.menu-convert',
      label: message('Convert all notes'),
      icon: <ConvertIcon size="sm" />,
      edits: true,
      items: [cmd('references.notes-to-endnotes'), cmd('references.notes-to-footnotes'), cmd('references.notes-swap')],
    },
    cmd('references.notes-settings'),
  ],
};

const CONTROLS_SUBMENU: MenuNode = {
  type: 'submenu',
  id: 'references.menu-controls',
  label: message('Content control'),
  icon: <ScanIcon size="sm" />,
  edits: true,
  items: [
    ...CONTROL_MENU_IDS.map(id => cmd(id)),
    sep,
    cmd('references.control-remove'),
    sep,
    cmd('references.control-settings'),
    {
      type: 'submenu',
      id: 'references.menu-highlight',
      label: message('Highlight settings'),
      edits: true,
      items: [cmd('references.control-no-highlight'), sep, {type: 'custom', id: 'references.highlight-color', render: close => <HighlightColorRow close={close} />}],
    },
  ],
};

const FORM_FIELD_COUNT = 8;

const FORMS_SUBMENU: MenuNode = {
  type: 'submenu',
  id: 'references.menu-forms',
  label: message('Forms'),
  icon: <FormsIcon size="sm" />,
  items: [
    ...FORM_MENU_IDS.slice(0, FORM_FIELD_COUNT).map(id => cmd(id)),
    sep,
    {type: 'submenu', id: 'references.menu-form-presets', label: message('Formatted text fields'), items: FORM_MENU_IDS.slice(FORM_FIELD_COUNT).map(id => cmd(id))},
    sep,
    {
      type: 'submenu',
      id: 'references.menu-fill-for',
      label: message('Insert fields for'),
      icon: <TwoUsersIcon size="sm" />,
      edits: true,
      items: [{type: 'custom', id: 'references.role-insert', render: close => <RoleRows close={close} mode="insert" />}],
    },
    cmd('references.form-roles'),
    cmd('references.form-settings'),
    sep,
    cmd('references.form-preview'),
    {
      type: 'submenu',
      id: 'references.menu-view-as',
      label: message('View form as'),
      items: [{type: 'custom', id: 'references.role-preview', render: close => <RoleRows close={close} mode="preview" />}],
    },
    cmd('references.form-prev'),
    cmd('references.form-next'),
    cmd('references.form-clear'),
    sep,
    cmd('references.form-save-pdf'),
  ],
};

const REFERENCE_ROWS: MenuNode[] = [
  NOTES_SUBMENU,
  sep,
  cmd('references.bookmarks'),
  cmd('references.caption'),
  cmd('references.crossref'),
  sep,
  cmd('references.tof'),
  cmd('references.tof-update'),
  TOC_LEVEL_SUBMENU,
  sep,
  cmd('references.datetime'),
  CONTROLS_SUBMENU,
];

export const referencesDomain: DocsDomain = {
  commands: REFERENCES_COMMANDS,
  subscriptions: [
    {name: 'asc_onTextLanguage', coalesce: true},
    {name: 'asc_onDialogAddHyperlink'},
  ],
  panels: {form: FormSettingsPanel},
  menus: {
    insert: [sep, TOC_SUBMENU, ...REFERENCE_ROWS, sep, cmd('references.hyperlink', {icon: <LinkIcon size="sm" />})],
    tools: [FORMS_SUBMENU, sep],
  },
  preload() {
    preloadReferenceDialogs();
    TocStyleTiles.preload();
    FormSettingsPanel.preload();
  },
};
