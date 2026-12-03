import {useEffect, useState} from 'react';
import {Button, Checkbox, useDialogContext} from '../../../../ui';
import {message, Trans} from '../../../../i18n';
import {useEngine} from '../../../../engine/engine-context';
import {CancelButton, Label, LanguageSelect, PickList, PrimaryButton, RefsDialog} from '../ui';

interface FormatItem {
  format: string;
  value: string;
}

const AUTO_KEY = 'docs.date-auto-update';
const DEFAULTS_KEY = 'docs.datetime-defaults';

function readDefaults(): Record<number, string> {
  try {
    return JSON.parse(localStorage.getItem(DEFAULTS_KEY) ?? '{}');
  } catch {
    return {};
  }
}

function readAuto() {
  try {
    return localStorage.getItem(AUTO_KEY) === '1';
  } catch {
    return false;
  }
}

export function DateTimeDialog({lang: initialLang}: {lang: number}) {
  const engine = useEngine();
  const {close} = useDialogContext();
  const [lang, setLang] = useState(initialLang);
  const [formats, setFormats] = useState<FormatItem[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [auto, setAuto] = useState(readAuto);
  const [confirming, setConfirming] = useState(false);
  const [defaults, setDefaults] = useState(readDefaults);

  useEffect(() => {
    let cancelled = false;
    void engine.client.host<FormatItem[]>('refsDateFormats', lang).then(items => {
      if (cancelled) return;
      setFormats(items ?? []);
      const preferred = defaults[lang];
      setSelected(items?.some(item => item.format === preferred) ? preferred : (items?.[0]?.format ?? null));
    });
    return () => {
      cancelled = true;
    };
  }, [engine, lang, defaults]);

  const setAutoUpdate = (value: boolean) => {
    setAuto(value);
    try {
      localStorage.setItem(AUTO_KEY, value ? '1' : '0');
    } catch {}
  };

  const apply = async (format = selected) => {
    if (format === null) return;
    await engine.client.host('refsDateInsert', {lang, format, update: auto});
    close(true);
  };

  const saveDefault = () => {
    if (selected === null) return;
    const next = {...defaults, [lang]: selected};
    setDefaults(next);
    try {
      localStorage.setItem(DEFAULTS_KEY, JSON.stringify(next));
    } catch {}
    setConfirming(false);
  };

  return (
    <RefsDialog
      title={message('Date and time')}
      size="sm"
      bodyClassName="flex flex-col gap-14"
      footer={
        <>
          <CancelButton />
          <PrimaryButton label={message('OK')} disabled={selected === null} onClick={() => void apply()} />
        </>
      }
    >
      <LanguageSelect value={lang} onChange={setLang} label={<Trans message="Language" />} />
      <div>
        <Label>
          <Trans message="Formats" />
        </Label>
        <PickList
          height={170}
          items={formats.map(item => ({key: item.format, label: item.value}))}
          selected={selected}
          onSelect={setSelected}
          onActivate={format => void apply(format)}
        />
      </div>
      <div className="flex items-center justify-between gap-8">
        <Checkbox checked={auto} onChange={event => setAutoUpdate(event.target.checked)}>
          <Trans message="Update automatically" />
        </Checkbox>
        {confirming ? (
          <div className="flex items-center gap-4">
            <Button variant="text" size="xs" onClick={() => setConfirming(false)}>
              <Trans message="No" />
            </Button>
            <Button variant="flat" color="primary" size="xs" onClick={saveDefault}>
              <Trans message="Yes" />
            </Button>
          </div>
        ) : (
          <Button variant="text" size="xs" disabled={selected === null} onClick={() => setConfirming(true)}>
            <Trans message="Set as default" />
          </Button>
        )}
      </div>
      {confirming && (
        <div className="text-sm text-muted">
          <Trans message='Set default format for this language: ":format"?' values={{format: formats.find(item => item.format === selected)?.value ?? ''}} />
        </div>
      )}
    </RefsDialog>
  );
}
