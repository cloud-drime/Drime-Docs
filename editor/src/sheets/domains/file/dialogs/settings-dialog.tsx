import {ReactNode, useEffect, useMemo, useState} from 'react';
import {message, Trans, useLocale, useTrans} from '../../../../i18n';
import {Button, Checkbox, Dialog, DialogBody, DialogFooter, DialogHeader, Option, PillTabs, type PrimitiveValue, Select, toast, useDialogContext} from '../../../../ui';
import {useEngine} from '../../../../engine/engine-context';
import {useEditorMode} from '../../../../commands/command-context';
import {TabPanes} from '../../../../shell/engine-dialog';
import {NumberField} from '../../../../shell/number-field';
import {loadSheetPreferences, saveSheetPreferences} from '../preferences';

type Tab = 'general' | 'calculation';

interface WorkbookSettings {
  date1904: boolean;
  iterative: boolean;
  maxIterations: number;
  maxChange: number;
  locale: number;
  horizontalScroll: boolean;
  verticalScroll: boolean;
}

const LOCALES: [number, string][] = [
  [1033, 'en-US'],
  [2057, 'en-GB'],
  [1036, 'fr-FR'],
  [2060, 'fr-BE'],
  [4108, 'fr-CH'],
  [3084, 'fr-CA'],
  [1031, 'de-DE'],
  [2055, 'de-CH'],
  [3079, 'de-AT'],
  [3082, 'es-ES'],
  [2058, 'es-MX'],
  [1040, 'it-IT'],
  [2070, 'pt-PT'],
  [1046, 'pt-BR'],
  [1043, 'nl-NL'],
  [2067, 'nl-BE'],
  [1045, 'pl-PL'],
  [1029, 'cs-CZ'],
  [1053, 'sv-SE'],
  [1030, 'da-DK'],
  [1044, 'nb-NO'],
  [1035, 'fi-FI'],
  [1055, 'tr-TR'],
  [1058, 'uk-UA'],
  [1049, 'ru-RU'],
  [1032, 'el-GR'],
  [1041, 'ja-JP'],
  [1042, 'ko-KR'],
  [2052, 'zh-CN'],
  [1028, 'zh-TW'],
];

function localeLabel(tag: string, display: Intl.DisplayNames | null) {
  const name = display?.of(tag) ?? tag;
  const sample = `${new Intl.NumberFormat(tag).format(1234.56)} · ${new Intl.DateTimeFormat(tag).format(new Date(2000, 11, 31))}`;
  return {name, sample};
}

function SettingRow({title, description, children}: {title: ReactNode; description: ReactNode; children: ReactNode}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-24 border-b border-divider py-16 last:border-b-0">
      <div className="flex min-w-0 flex-col gap-10">
        <div className="text-sm font-medium text-main">{title}</div>
        {children}
      </div>
      <p className="text-sm text-muted">{description}</p>
    </div>
  );
}

export function SpreadsheetSettingsDialog() {
  const {close} = useDialogContext();
  const engine = useEngine();
  const editable = useEditorMode() !== 'view';
  const uiLocale = useLocale() || 'en';
  const {trans} = useTrans();
  const [tab, setTab] = useState<Tab>('general');
  const [values, setValues] = useState<WorkbookSettings | null>(null);
  const [initial, setInitial] = useState<WorkbookSettings | null>(null);
  const [r1c1, setR1c1] = useState(() => !!loadSheetPreferences().r1c1);

  useEffect(() => {
    void engine.client.host<WorkbookSettings>('cellSettings').then(settings => {
      setValues(settings);
      setInitial(settings);
    });
  }, [engine]);

  const display = useMemo(() => {
    try {
      return new Intl.DisplayNames([uiLocale], {type: 'language'});
    } catch {
      return null;
    }
  }, [uiLocale]);

  const set = <K extends keyof WorkbookSettings>(key: K, value: WorkbookSettings[K]) => setValues(current => (current ? {...current, [key]: value} : current));

  const save = async () => {
    if (!values || !initial) return;
    const changed: Partial<WorkbookSettings> & {r1c1?: boolean} = {r1c1};
    if (editable) {
      if (values.date1904 !== initial.date1904) changed.date1904 = values.date1904;
      if (values.iterative !== initial.iterative || values.maxIterations !== initial.maxIterations || values.maxChange !== initial.maxChange) {
        changed.iterative = values.iterative;
        changed.maxIterations = values.maxIterations;
        changed.maxChange = values.maxChange;
      }
      if (values.horizontalScroll !== initial.horizontalScroll) changed.horizontalScroll = values.horizontalScroll;
      if (values.verticalScroll !== initial.verticalScroll) changed.verticalScroll = values.verticalScroll;
    }
    if (values.locale !== initial.locale) changed.locale = values.locale;
    await engine.client.host('cellApplySettings', changed);
    saveSheetPreferences({...loadSheetPreferences(), locale: values.locale, r1c1});
    toast(message('Settings saved'));
    close();
  };

  const general = values && (
    <div className="flex flex-col">
      <SettingRow title={<Trans message="Locale" />} description={<Trans message="Sets how numbers, dates, times and currencies are written and read in this spreadsheet on this device." />}>
        <Select aria-label={trans(message('Locale'))} selectedValue={values.locale} onSelectionChange={(next: PrimitiveValue) => set('locale', Number(next))} showSearchField>
          {LOCALES.map(([lcid, tag]) => {
            const {name, sample} = localeLabel(tag, display);
            return (
              <Option key={lcid} value={lcid} description={sample}>
                {name}
              </Option>
            );
          })}
        </Select>
      </SettingRow>
      <SettingRow title={<Trans message="Cell references" />} description={<Trans message="R1C1 numbers both rows and columns, for example R2C3 instead of C2." />}>
        <Checkbox checked={r1c1} onChange={event => setR1c1(event.target.checked)}>
          <Trans message="Use R1C1 reference style" />
        </Checkbox>
      </SettingRow>
      <SettingRow title={<Trans message="Dates" />} description={<Trans message="Counts dates from January 1, 1904 instead of 1900, as some older spreadsheets do. Existing dates shift by four years." />}>
        <Checkbox checked={values.date1904} disabled={!editable} onChange={event => set('date1904', event.target.checked)}>
          <Trans message="Use the 1904 date system" />
        </Checkbox>
      </SettingRow>
      <SettingRow title={<Trans message="Scroll bars" />} description={<Trans message="Saved with the spreadsheet for everyone who opens it." />}>
        <div className="flex flex-col gap-8">
          <Checkbox checked={values.horizontalScroll} disabled={!editable} onChange={event => set('horizontalScroll', event.target.checked)}>
            <Trans message="Horizontal scroll bar" />
          </Checkbox>
          <Checkbox checked={values.verticalScroll} disabled={!editable} onChange={event => set('verticalScroll', event.target.checked)}>
            <Trans message="Vertical scroll bar" />
          </Checkbox>
        </div>
      </SettingRow>
    </div>
  );

  const calculation = values && (
    <div className="flex flex-col">
      <SettingRow
        title={<Trans message="Calculation mode" />}
        description={<Trans message="Formulas, pivot tables and charts update as soon as the data they use changes. Recalculate everything at any time with F9." />}
      >
        <div className="flex items-center gap-10">
          <span className="text-sm text-main">
            <Trans message="Automatic" />
          </span>
          <Button variant="outline" size="xs" disabled={!editable} onClick={() => void engine.client.call('asc_calculate', 4)}>
            <Trans message="Recalculate now" />
          </Button>
        </div>
      </SettingRow>
      <SettingRow
        title={<Trans message="Iterative calculation" />}
        description={<Trans message="Lets formulas with circular references resolve by repeating the calculation until the result changes by less than the maximum change, or the maximum number of iterations is reached." />}
      >
        <Select
          aria-label={trans(message('Iterative calculation'))}
          disabled={!editable}
          selectedValue={values.iterative ? 'on' : 'off'}
          onSelectionChange={(next: PrimitiveValue) => set('iterative', next === 'on')}
        >
          <Option value="off">
            <Trans message="Off" />
          </Option>
          <Option value="on">
            <Trans message="On" />
          </Option>
        </Select>
        <div className="grid grid-cols-2 gap-10">
          <NumberField
            label={<Trans message="Maximum iterations" />}
            value={values.maxIterations}
            min={1}
            max={32767}
            disabled={!editable || !values.iterative}
            onChange={value => set('maxIterations', value)}
          />
          <NumberField
            label={<Trans message="Maximum change" />}
            value={values.maxChange}
            min={0}
            step={0.001}
            decimals={5}
            disabled={!editable || !values.iterative}
            onChange={value => set('maxChange', value)}
          />
        </div>
      </SettingRow>
    </div>
  );

  return (
    <Dialog size="w-[720px]">
      <DialogHeader>
        <Trans message="Spreadsheet settings" />
      </DialogHeader>
      <DialogBody>
        <PillTabs
          size="sm"
          value={tab}
          onChange={next => setTab(next as Tab)}
          items={[
            {key: 'general', label: <Trans message="General" />},
            {key: 'calculation', label: <Trans message="Calculation" />},
          ]}
        />
        <TabPanes
          className="mt-8 min-h-[420px]"
          active={tab}
          panes={[
            {key: 'general', content: general},
            {key: 'calculation', content: calculation},
          ]}
        />
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" disabled={!values} onClick={() => void save()}>
          <Trans message="Save settings" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
