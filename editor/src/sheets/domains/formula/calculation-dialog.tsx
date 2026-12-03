import {ReactNode, useMemo, useState} from 'react';
import {message, Trans, useLocale, useTrans} from '../../../i18n';
import {Button, Dialog, DialogBody, DialogFooter, DialogHeader, Option, type PrimitiveValue, Select, Switch, TextField, useDialogContext} from '../../../ui';
import type {EngineHandle} from '../../../engine/engine-context';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {NumberField} from '../../../shell/number-field';
import {applyPreferences, type FormulaPreferences, readPreferences, savePreferences} from './preferences';

interface CalcSettings {
  iterative: boolean;
  maxIterations: number;
  maxChange: number;
  date1904: boolean;
}

const FUNCTION_LANGS = ['en', 'be', 'bg', 'ca', 'cs', 'da', 'de', 'el', 'es', 'fi', 'fr', 'hu', 'hy', 'id', 'it', 'ja', 'ko', 'lo', 'lv', 'nb', 'nl', 'pl', 'pt', 'pt-br', 'ro', 'ru', 'sk', 'sl', 'sr', 'sr-cyrl', 'sv', 'tr', 'uk', 'vi', 'zh', 'zh-tw'];

function languageName(code: string, locale: string) {
  const tag = code.replace(/-(\w+)$/, (_, region: string) => (region === 'cyrl' ? '-Cyrl' : `-${region.toUpperCase()}`));
  try {
    const name = new Intl.DisplayNames([locale || 'en'], {type: 'language'}).of(tag);
    return name ? name.charAt(0).toLocaleUpperCase(locale) + name.slice(1) : code;
  } catch {
    return code;
  }
}

function Row({title, description, children}: {title: ReactNode; description?: ReactNode; children: ReactNode}) {
  return (
    <div className="flex items-start justify-between gap-16 py-10">
      <div className="min-w-0">
        <div className="text-sm font-medium">{title}</div>
        {description && <p className="mt-2 text-xs text-muted">{description}</p>}
      </div>
      <div className="flex-shrink-0">{children}</div>
    </div>
  );
}

function CalculationSettingsDialog({settings: initial, preferences: initialPreferences}: {settings: CalcSettings; preferences: FormulaPreferences}) {
  const {close} = useDialogContext<{settings: CalcSettings; preferences: FormulaPreferences}>();
  const {trans} = useTrans();
  const locale = useLocale() || 'en';
  const [settings, setSettings] = useState(initial);
  const [preferences, setPreferences] = useState(initialPreferences);
  const [maxChange, setMaxChange] = useState(String(initial.maxChange));
  const languages = useMemo(
    () =>
      FUNCTION_LANGS.map(code => ({code, name: languageName(code, locale)})).sort((a, b) => (a.code === 'en' ? -1 : b.code === 'en' ? 1 : a.name.localeCompare(b.name, locale))),
    [locale],
  );
  const changeValid = /^\d*[.,]?\d+$/.test(maxChange.trim()) && Number(maxChange.replace(',', '.')) > 0;

  return (
    <Dialog size="lg">
      <DialogHeader>
        <Trans message="Calculation settings" />
      </DialogHeader>
      <DialogBody>
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
          <Trans message="Calculation" />
        </h3>
        <div className="divide-y divide-divider">
          <Row title={<Trans message="Iterative calculation" />} description={<Trans message="Lets formulas with circular references settle by repeating the calculation." />}>
            <Switch checked={settings.iterative} onChange={event => setSettings({...settings, iterative: event.target.checked})} aria-label={trans(message('Iterative calculation'))} />
          </Row>
          <Row title={<Trans message="Maximum iterations" />}>
            <NumberField className="w-[120px]" value={settings.maxIterations} min={1} max={32767} disabled={!settings.iterative} ariaLabel={trans(message('Maximum iterations'))} onChange={value => setSettings({...settings, maxIterations: value})} />
          </Row>
          <Row title={<Trans message="Maximum change" />} description={<Trans message="Stops once results change less than this between iterations." />}>
            <TextField
              className="w-[120px]"
              value={maxChange}
              disabled={!settings.iterative}
              invalid={!changeValid}
              aria-label={trans(message('Maximum change'))}
              onChange={event => setMaxChange(event.target.value)}
            />
          </Row>
          <Row title={<Trans message="Use the 1904 date system" />} description={<Trans message="Counts dates from January 1, 1904 instead of 1900, as some older spreadsheets do. Existing dates shift by four years." />}>
            <Switch checked={settings.date1904} onChange={event => setSettings({...settings, date1904: event.target.checked})} aria-label={trans(message('Use the 1904 date system'))} />
          </Row>
        </div>
        <h3 className="mb-2 mt-18 text-xs font-semibold uppercase tracking-wide text-muted">
          <Trans message="Formulas" />
        </h3>
        <div className="divide-y divide-divider">
          <Row title={<Trans message="Function language" />} description={<Trans message="Language of function names in formulas. Files always store them in English." />}>
            <Select
              className="w-[200px]"
              aria-label={trans(message('Function language'))}
              showSearchField
              selectedValue={preferences.functionLang}
              onSelectionChange={(value: PrimitiveValue) => setPreferences({...preferences, functionLang: String(value)})}
            >
              {languages.map(language => (
                <Option key={language.code} value={language.code}>
                  {language.name}
                </Option>
              ))}
            </Select>
          </Row>
          <Row title={<Trans message="R1C1 reference style" />} description={<Trans message="Shows references as row and column numbers, for example R2C3." />}>
            <Switch checked={preferences.r1c1} onChange={event => setPreferences({...preferences, r1c1: event.target.checked})} aria-label={trans(message('R1C1 reference style'))} />
          </Row>
          <Row title={<Trans message="Function hints" />} description={<Trans message="Shows the arguments of the function you are typing." />}>
            <Switch checked={preferences.hints} onChange={event => setPreferences({...preferences, hints: event.target.checked})} aria-label={trans(message('Function hints'))} />
          </Row>
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button
          variant="flat"
          color="primary"
          disabled={settings.iterative && !changeValid}
          onClick={() => close({settings: {...settings, maxChange: changeValid ? Number(maxChange.replace(',', '.')) : initial.maxChange}, preferences})}
        >
          <Trans message="Save" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

export async function runCalculationSettings(engine: EngineHandle) {
  const settings = await engine.client.host<CalcSettings>('cellCalcSettings').catch(() => null);
  if (!settings) return;
  const result = await openEngineDialog<{settings: CalcSettings; preferences: FormulaPreferences}, {settings: CalcSettings; preferences: FormulaPreferences}>(
    engine,
    CalculationSettingsDialog,
    {settings, preferences: readPreferences()},
  );
  if (!result) return;
  await engine.client.host('cellSetCalcSettings', result.settings).catch(() => {});
  savePreferences(result.preferences);
  applyPreferences(engine, result.preferences);
}
