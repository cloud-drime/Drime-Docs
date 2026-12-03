import {ReactNode, useEffect, useState} from 'react';
import {MonitorIcon, StorageLogoIcon} from '@drime-docs/icons';
import clsx from 'clsx';
import {message, Trans, useTrans} from '../../../i18n';
import {PillTabs} from '../../../ui';
import {useEngine, useEngineValue} from '../../../engine/engine-context';
import {PanelActionRow, PanelFrame} from '../../../shell/panels/panel-frame';
import {useStorageName} from '../../../shell/file/brand';
import type {EngineHandle} from '../../../engine/engine-context';
import {useEditing} from '../slide-state';
import {importTheme, importThemeFromDevice} from './theme-import';

interface SlideTheme {
  id: string;
  name: string;
  index: number;
  dark: boolean;
  fonts: {heading: string; body: string};
  colors: {background: string; text: string; accents: string[]};
  thumbnail: string;
}

interface CurrentTheme {
  id: string | null;
  name: string | null;
  index: number;
}

interface DocumentTheme {
  index: number;
  name: string;
  slide: number | null;
}

type Scope = 'deck' | 'selection';

const NO_THEMES: SlideTheme[] = [];
const NO_DOCUMENT_THEMES: DocumentTheme[] = [];

function ThemeTile({label, selected, background, image, details, onPick}: {label: string; selected: boolean; background?: string; image: string | null; details?: ReactNode; onPick: () => void}) {
  return (
    <button type="button" aria-pressed={selected} className="docs-press group flex flex-col gap-6 text-left outline-none" onMouseDown={event => event.preventDefault()} onClick={onPick}>
      <span
        className={clsx(
          'block aspect-video overflow-hidden rounded-xl border transition-shadow',
          selected ? 'border-transparent ring-2 ring-text-main ring-offset-2 ring-offset-paper' : 'border-divider group-hover:ring-2 group-hover:ring-divider group-focus-visible:ring-2 group-focus-visible:ring-primary/40',
        )}
        style={background ? {background} : undefined}
      >
        {image && <img src={image} alt="" draggable={false} loading="lazy" className="block h-full w-full object-cover" />}
      </span>
      <span className="flex items-center gap-6 px-2">
        <span className="min-w-0 flex-auto truncate text-[13px] text-main">{label}</span>
        {details}
      </span>
    </button>
  );
}

export function ThemePanel() {
  const engine = useEngine();
  const {trans} = useTrans();
  const live = useEngineValue('slide:themes', args => (args[0] as SlideTheme[] | undefined) ?? NO_THEMES, NO_THEMES);
  const current = useEngineValue('slide:theme', args => (args[0] as CurrentTheme | undefined) ?? null, null);
  const documentThemes = useEngineValue('slide:document-themes', args => (args[0] as DocumentTheme[] | undefined) ?? NO_DOCUMENT_THEMES, NO_DOCUMENT_THEMES);
  const editing = useEditing();
  const [importing, setImporting] = useState(false);
  const storage = useStorageName();
  const [themes, setThemes] = useState(live);
  const [scope, setScope] = useState<Scope>('deck');

  useEffect(() => {
    if (live.length) {
      setThemes(live);
      return;
    }
    let cancelled = false;
    void engine.client
      .host<{themes: SlideTheme[]}>('slideThemes')
      .then(result => !cancelled && setThemes(result.themes))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [engine, live]);

  const target = scope;
  const others = documentThemes.filter(item => !themes.some(theme => theme.name === item.name));
  const previewKey = others.map(item => item.slide ?? '').join(',');
  const [previews, setPreviews] = useState<Record<number, string>>({});

  useEffect(() => {
    const slides = previewKey.split(',').filter(Boolean).map(Number);
    if (!slides.length) return;
    let cancelled = false;
    void engine.client
      .host<Record<number, string>>('slideImages', slides, 576)
      .then(images => !cancelled && setPreviews(images))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [engine, previewKey]);
  const startImport = async (from: (engine: EngineHandle, scope: Scope) => Promise<boolean>) => {
    setImporting(true);
    await from(engine, target);
    setImporting(false);
  };

  return (
    <PanelFrame
      title={<Trans message="Theme" />}
      footer={
        <div className="flex flex-col">
          <span className="pb-6 text-xs font-medium text-muted">{importing ? <Trans message="Importing…" /> : <Trans message="Import a theme" />}</span>
          <PanelActionRow icon={<MonitorIcon size="sm" />} disabled={!editing || importing} onClick={() => void startImport(importThemeFromDevice)}>
            <Trans message="Upload from device" />
          </PanelActionRow>
          {!!engine.host.files.pick && (
            <PanelActionRow icon={<StorageLogoIcon size="sm" />} disabled={!editing || importing} onClick={() => void startImport(importTheme)}>
              <Trans message="Upload from :storage" values={{storage}} />
            </PanelActionRow>
          )}
        </div>
      }
    >
      <div className="flex-shrink-0 px-16 pb-12 pt-16">
        <PillTabs<Scope>
          size="sm"
          fullWidth
          aria-label={trans(message('Apply to'))}
          value={scope}
          onChange={setScope}
          items={[
            {key: 'deck', label: <Trans message="All slides" />},
            {key: 'selection', label: <Trans message="Selected slides" />},
          ]}
        />
      </div>
      <div className="docs-scrollbar min-h-0 flex-auto overflow-y-auto px-16 pb-16 pt-6" data-slide-themes>
        {!!others.length && (
          <section className="mb-18 flex flex-col gap-10 border-b border-divider pb-18" data-document-themes>
            <h3 className="text-[13px] font-semibold text-main">
              <Trans message="In this presentation" />
            </h3>
            {others.map(item => (
              <ThemeTile
                key={item.index}
                label={item.name}
                image={item.slide === null ? null : previews[item.slide] ?? null}
                selected={current?.id === null && current?.name === item.name}
                onPick={() => {
                  void engine.client.host('slideApplyDocumentTheme', item.index, target);
                  engine.focus();
                }}
              />
            ))}
          </section>
        )}
        <div className="flex flex-col gap-14">
          {themes.map(theme => (
            <ThemeTile
              key={theme.id}
              label={theme.name}
              image={theme.thumbnail}
              background={theme.colors.background}
              selected={current?.id === theme.id}
              details={
                <span className="flex flex-shrink-0 gap-2" aria-hidden>
                  {theme.colors.accents.slice(0, 4).map((colour, index) => (
                    <span key={index} className="h-10 w-10 rounded-full border border-divider" style={{background: colour}} />
                  ))}
                </span>
              }
              onPick={() => {
                void engine.client.host('slideApplyTheme', theme.id, target);
                engine.focus();
              }}
            />
          ))}
        </div>
      </div>
    </PanelFrame>
  );
}
