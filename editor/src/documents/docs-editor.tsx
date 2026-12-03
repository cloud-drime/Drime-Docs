import {message} from '../i18n';
import {OfficeMenu, OfficeMenubar} from '../shell/menus/office-menubar';
import {createOfficeEditor, type OfficeChromeProps, OfficeLayout, type OfficeEditorProps} from '../shell/office-editor';
import {ChartTitleOverlay} from '../charts/chart-title-overlay';
import {DOCS_MENUS, DOCS_READER_MENUS, DOCS_VIEW_MENUS} from './docs-menus';
import {DocsToolbar} from './docs-toolbar';
import {TEXT_COMMANDS} from './commands/text-commands';
import {DOCS_DOMAINS} from './domains';
import {ContextMenuHost, FloatingToolbarHost} from './domains/context';
import {FileRuntime} from './domains/file/runtime';
import {LayoutRuntime} from './domains/layout/runtime';
import {ModeSelector, ReviewHeaderActions} from './domains/review';
import {type ChromeMode, useChromeMode} from './domains/review/mode-selector';
import {HeadingPlace, OutlineButton} from './domains/navigation';
import {ReferencesOverlay} from './domains/references';
import {DocsViewRuntime, LiveWordCount} from './domains/view';
import {VideoSupport} from '../media/video';

const MENUS_BY_CHROME: Record<ChromeMode, OfficeMenu[]> = {full: DOCS_MENUS, view: DOCS_VIEW_MENUS, reader: DOCS_READER_MENUS};
const EDITING_PANELS = ['image', 'shape', 'chart', 'textart', 'equation', 'table', 'headerfooter', 'form', 'review'];

export type DocsEditorProps = OfficeEditorProps;

function DocsChrome(props: OfficeChromeProps) {
  const chrome = useChromeMode();
  return (
    <OfficeLayout
      {...props}
      menubar={<OfficeMenubar menus={MENUS_BY_CHROME[chrome]} />}
      toolbar={<DocsToolbar />}
      toolbarEnd={<ModeSelector />}
      actions={<ReviewHeaderActions />}
      hiddenPanels={chrome === 'full' ? undefined : EDITING_PANELS}
      overlays={
        <>
          <FileRuntime />
          <LayoutRuntime />
          <DocsViewRuntime />
          <VideoSupport insertCommand="videoInsert" gifs suggestions />
          <HeadingPlace />
          <ReferencesOverlay />
          {chrome === 'full' && <ChartTitleOverlay />}
          <ContextMenuHost />
          <FloatingToolbarHost pills={chrome === 'full'} />
        </>
      }
    >
      {props.frame}
      <OutlineButton />
      <LiveWordCount />
    </OfficeLayout>
  );
}

export const DocsEditor = createOfficeEditor({
  documentType: 'word',
  domains: DOCS_DOMAINS,
  commands: TEXT_COMMANDS,
  notFound: message('Document not found or access denied.'),
  loadingClassName: 'bg-[rgb(var(--office-canvas))]',
  Chrome: DocsChrome,
});
