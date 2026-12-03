import {useEffect, useRef} from 'react';
import {message} from '../i18n';
import {useEngine, useEngineValue} from '../engine/engine-context';
import {useEditorMode} from '../commands/command-context';
import {OfficeMenubar} from '../shell/menus/office-menubar';
import {createOfficeEditor, type OfficeChromeProps, OfficeLayout, type OfficeEditorProps} from '../shell/office-editor';
import {SLIDES_DOMAINS} from './domains';
import {SlidesModeSelector} from './domains/view';
import {ReviewActions} from '../comments/header-button';
import {SLIDES_MENUS, SLIDES_READER_MENUS} from './slides-menus';
import {SlidesToolbar} from './slides-toolbar';
import {SlidesContextMenu} from './slides-context-menu';
import {FilmstripRail, GridLayer} from './slides-filmstrip';
import {PresentButton, SlideshowControls} from './slides-present';
import './slides.css';

const RUNTIMES = SLIDES_DOMAINS.flatMap(domain => (domain.runtime ? [domain.runtime] : []));
const ATTRIBUTES = {'data-slides-editor': true};
const EDITING_PANELS = ['layout', 'background', 'theme', 'motion'];

export type SlidesEditorProps = OfficeEditorProps;

function SlidesMenubar() {
  return <OfficeMenubar menus={useEditorMode() === 'view' ? SLIDES_READER_MENUS : SLIDES_MENUS} />;
}

function SlidesToolbarRow() {
  return <SlidesToolbar reading={useEditorMode() === 'view'} />;
}

function SlidesChrome(props: OfficeChromeProps) {
  const engine = useEngine();
  const stage = useRef<HTMLDivElement>(null);
  const canEdit = !!props.permissions?.canEdit;
  const viewing = useEditorMode() === 'view';
  const presenting = useEngineValue('slide:show', args => !!args[0], false);

  useEffect(() => {
    engine.store.set('docs:can-edit', canEdit);
  }, [engine, canEdit]);

  return (
    <OfficeLayout
      {...props}
      attributes={ATTRIBUTES}
      menubar={<SlidesMenubar />}
      toolbar={<SlidesToolbarRow />}
      toolbarEnd={<SlidesModeSelector canEdit={canEdit} />}
      actions={
        <>
          <ReviewActions />
          <PresentButton />
        </>
      }
      hiddenPanels={viewing ? EDITING_PANELS : undefined}
      overlays={
        <>
          {RUNTIMES.map((Runtime, index) => (
            <Runtime key={index} />
          ))}
          <SlidesContextMenu />
        </>
      }
    >
      <div ref={stage} data-slides-stage data-presenting={presenting || undefined} className="relative h-full w-full bg-transparent">
        {props.frame}
        {props.status === 'ready' && (
          <>
            <FilmstripRail />
            <GridLayer />
            <SlideshowControls stage={stage} />
          </>
        )}
      </div>
    </OfficeLayout>
  );
}

export const SlidesEditor = createOfficeEditor({
  documentType: 'slide',
  domains: SLIDES_DOMAINS,
  notFound: message('Presentation not found or access denied.'),
  loadingClassName: 'rounded-2xl bg-[rgb(var(--office-canvas))]',
  Chrome: SlidesChrome,
});
