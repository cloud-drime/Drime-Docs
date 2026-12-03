import {useEffect} from 'react';
import {message} from '../i18n';
import {useEngine, useEngineValue} from '../engine/engine-context';
import {useEditorMode} from '../commands/command-context';
import {OfficeMenubar} from '../shell/menus/office-menubar';
import {createOfficeEditor, type OfficeChromeProps, OfficeLayout, type OfficeEditorProps} from '../shell/office-editor';
import {SHEETS_DOMAINS} from './domains';
import {FormulaBar} from './domains/formula';
import {SheetTabs} from './domains/tabs';
import {SheetsModeSelector} from './domains/view';
import {ReviewActions} from '../comments/header-button';
import {SHEETS_MENUS, SHEETS_READER_MENUS, SHEETS_TAB_MENU, SHEETS_VIEW_MENUS} from './sheets-menus';
import {SheetsToolbar} from './sheets-toolbar';

const RUNTIMES = SHEETS_DOMAINS.flatMap(domain => (domain.runtime ? [domain.runtime] : []));
const ATTRIBUTES = {'data-sheets-editor': true};

export type SheetsEditorProps = OfficeEditorProps;

const EDITING_PANELS = ['chart', 'pivot', 'slicer', 'sparkline', 'table-style'];

function SheetsMenubar({canEdit}: {canEdit: boolean}) {
  const viewing = useEditorMode() === 'view';
  return <OfficeMenubar menus={viewing ? (canEdit ? SHEETS_VIEW_MENUS : SHEETS_READER_MENUS) : SHEETS_MENUS} />;
}

function SheetsToolbarRow() {
  return <SheetsToolbar reading={useEditorMode() === 'view'} />;
}

function SheetsChrome(props: OfficeChromeProps) {
  const engine = useEngine();
  const canEdit = !!props.permissions?.canEdit;
  const viewing = useEditorMode() === 'view';
  const paletteAdopted = useEngineValue('docs:palette', args => args[0] as boolean | undefined, undefined);

  useEffect(() => {
    engine.store.set('docs:can-edit', canEdit);
  }, [engine, canEdit]);

  useEffect(() => {
    if (paletteAdopted === undefined) return;
    engine.host.engine.adoptPalette?.(engine.fileId, paletteAdopted).catch(error => console.error(error));
  }, [engine, paletteAdopted]);

  return (
    <OfficeLayout
      {...props}
      attributes={ATTRIBUTES}
      menubar={<SheetsMenubar canEdit={canEdit} />}
      toolbar={<SheetsToolbarRow />}
      toolbarEnd={<SheetsModeSelector canEdit={canEdit} />}
      actions={<ReviewActions />}
      hiddenPanels={viewing ? EDITING_PANELS : undefined}
      overlays={RUNTIMES.map((Runtime, index) => (
        <Runtime key={index} />
      ))}
    >
      <div className="flex h-full min-h-0 flex-col bg-paper">
        <div className="relative min-h-0 flex-auto">
          {props.frame}
          <FormulaBar ready={props.status === 'ready'} />
        </div>
        <SheetTabs tabMenu={SHEETS_TAB_MENU} />
      </div>
    </OfficeLayout>
  );
}

export const SheetsEditor = createOfficeEditor({
  documentType: 'cell',
  domains: SHEETS_DOMAINS,
  notFound: message('Spreadsheet not found or access denied.'),
  loadingClassName: 'bg-paper',
  Chrome: SheetsChrome,
});
