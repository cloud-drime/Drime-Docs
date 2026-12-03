import {useEffect, useState} from 'react';
import {message, MessageDescriptor, Trans, useTrans} from '../../../i18n';
import {cmd, MenuNode, OfficeCommand, sep, ShortcutDef} from '../../../commands/command';
import {type EngineHandle, useEngine} from '../../../engine/engine-context';
import {OptionRow} from '../../../shell/menus/option-row';
import {type DocsHost, useDocsHost} from '../../../host';
import {toast} from '../../../ui';
import {stylesLocked, useHomeState} from './home-state';

interface ParagraphStyle {
  key: string;
  name: string;
  label: MessageDescriptor;
  shortcut?: ShortcutDef;
}

const PARAGRAPH_STYLES: ParagraphStyle[] = [
  {key: 'normal', name: 'Normal', label: message('Normal text'), shortcut: {key: '0', mod: true, alt: true}},
  {key: 'title', name: 'Title', label: message('Title')},
  {key: 'subtitle', name: 'Subtitle', label: message('Subtitle')},
  ...[1, 2, 3, 4, 5, 6].map(level => ({
    key: `heading-${level}`,
    name: `Heading ${level}`,
    label: message(`Heading ${level}`),
    shortcut: {key: String(level), mod: true, alt: true},
  })),
];

function useNamedLabel(template: string, style: ParagraphStyle) {
  const {trans} = useTrans();
  const locked = useHomeState(stylesLocked);
  const inPara = useHomeState(s => s.inPara);
  return {enabled: !locked && inPara, label: message(template, {values: {name: trans(style.label)}})};
}

export const PARAGRAPH_STYLE_COMMANDS: OfficeCommand[] = PARAGRAPH_STYLES.flatMap(style => [
  {
    id: `home.style-apply-${style.key}`,
    label: message("Apply ':name'", {values: {name: style.name}}),
    edits: true,
    shortcut: style.shortcut,
    useCommandState: () => useNamedLabel("Apply ':name'", style),
    run: ({engine}) => engine.client.host('homeParagraphStyle', style.name),
  },
  {
    id: `home.style-update-${style.key}`,
    label: message("Update ':name' to match", {values: {name: style.name}}),
    edits: true,
    useCommandState: () => useNamedLabel("Update ':name' to match", style),
    run: ({engine}) => engine.client.host('homeStyleUpdate', style.name),
  },
]);

const DEFAULT_STYLES_KEY = 'docs.defaultStyles.v1';

type StyleLooks = Record<string, unknown>;

async function readDefaultStyles(host: DocsHost): Promise<StyleLooks | null> {
  try {
    const stored = host.preferences ? await host.preferences.get(DEFAULT_STYLES_KEY) : JSON.parse(localStorage.getItem(DEFAULT_STYLES_KEY) ?? 'null');
    return stored && typeof stored === 'object' ? (stored as StyleLooks) : null;
  } catch {
    return null;
  }
}

async function writeDefaultStyles(host: DocsHost, looks: StyleLooks) {
  if (host.preferences) await host.preferences.set(DEFAULT_STYLES_KEY, looks);
  else localStorage.setItem(DEFAULT_STYLES_KEY, JSON.stringify(looks));
}

export async function resetStyles(engine: EngineHandle, host: DocsHost) {
  const xml = await host.files.blankStyles?.('word').catch(() => null);
  return engine.client.host('homeStylesReset', xml ?? null);
}

function StyleOptionRows({close}: {close: () => void}) {
  const engine = useEngine();
  const host = useDocsHost();
  const locked = useHomeState(stylesLocked);
  const [saved, setSaved] = useState<StyleLooks | null>(null);

  useEffect(() => {
    let live = true;
    void readDefaultStyles(host).then(looks => {
      if (live) setSaved(looks);
    });
    return () => {
      live = false;
    };
  }, [host]);

  return (
    <div>
      <OptionRow
        label={<Trans message="Save as my default styles" />}
        dataValue="save"
        onSelect={() => {
          close();
          void (async () => {
            try {
              const looks = await engine.client.host<StyleLooks>('homeStylesCapture');
              if (!looks) return;
              await writeDefaultStyles(host, looks);
              toast.positive(message('Saved as your default styles'));
            } catch {
              toast.danger(message('Your default styles could not be saved'));
            }
          })();
        }}
      />
      <OptionRow
        label={<Trans message="Use my default styles" />}
        dataValue="use"
        disabled={locked || !saved}
        onSelect={() => {
          close();
          if (saved) void engine.client.host('homeStylesApply', saved);
        }}
      />
      <OptionRow
        label={<Trans message="Reset styles" />}
        dataValue="reset"
        disabled={locked}
        onSelect={() => {
          close();
          void resetStyles(engine, host);
        }}
      />
    </div>
  );
}

export const paragraphStyleNodes = (): MenuNode[] => [
  ...PARAGRAPH_STYLES.map(
    (style): MenuNode => ({
      type: 'submenu',
      id: `home-format-style-${style.key}`,
      label: style.label,
      items: [cmd(`home.style-apply-${style.key}`, {icon: false}), cmd(`home.style-update-${style.key}`, {icon: false})],
    }),
  ),
  sep,
  {type: 'submenu', id: 'home-format-style-options', label: message('Options'), items: [{type: 'custom', id: 'home-style-options', render: close => <StyleOptionRows close={close} />}]},
];
