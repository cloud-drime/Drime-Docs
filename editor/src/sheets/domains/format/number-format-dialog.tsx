import {ReactNode, useEffect, useMemo, useState} from 'react';
import clsx from 'clsx';
import {message, type MessageDescriptor, Trans, useLocale, useTrans} from '../../../i18n';
import {Button, Checkbox, Dialog, DialogBody, DialogFooter, DialogHeader, MENU_ROW_RADIUS, Option, type PrimitiveValue, Select, TextField, useDialogContext} from '../../../ui';
import {useEngine} from '../../../engine/engine-context';
import {NumberField} from '../../../shell/number-field';

export interface NumberFormatResult {
  format: string;
}

interface DialogInit {
  format: string;
  type: number;
  decimals: number;
  separator: boolean;
  symbol: number | string | null;
  locale: number;
  symbols: {value: number | string; symbol: string; tag: string}[];
  regions: {value: number; tag: string}[];
}

interface FormatOption {
  format: string;
  label: string;
  negative?: boolean;
}

const T = {General: 0, Number: 1, Scientific: 2, Accounting: 3, Currency: 4, Date: 5, Time: 7, Percent: 8, Fraction: 9, Text: 10, Custom: 11};

const CATEGORIES: [number, MessageDescriptor][] = [
  [T.General, message('General')],
  [T.Number, message('Number')],
  [T.Scientific, message('Scientific')],
  [T.Accounting, message('Accounting')],
  [T.Currency, message('Currency')],
  [T.Date, message('Date')],
  [T.Time, message('Time')],
  [T.Percent, message('Percentage')],
  [T.Fraction, message('Fraction')],
  [T.Text, message('Text')],
  [T.Custom, message('Custom')],
];

const FRACTIONS: [string, MessageDescriptor][] = [
  ['# ?/?', message('Up to one digit (1/3)')],
  ['# ??/??', message('Up to two digits (12/25)')],
  ['# ???/???', message('Up to three digits (131/135)')],
  ['# ?/2', message('As halves (1/2)')],
  ['# ?/4', message('As fourths (2/4)')],
  ['# ?/8', message('As eighths (4/8)')],
  ['# ??/16', message('As sixteenths (8/16)')],
  ['# ?/10', message('As tenths (5/10)')],
  ['# ??/100', message('As hundredths (50/100)')],
];

const DECIMAL_TYPES = new Set([T.Number, T.Scientific, T.Accounting, T.Currency, T.Percent]);
const NEGATIVE_TYPES = new Set([T.Number, T.Currency, T.Accounting]);
const SYMBOL_TYPES = new Set([T.Currency, T.Accounting]);

function useLanguageNames() {
  const ui = useLocale() || 'en';
  return useMemo(() => {
    try {
      const names = new Intl.DisplayNames([ui], {type: 'language'});
      return (tag: string) => (tag ? names.of(tag) ?? tag : '');
    } catch {
      return (tag: string) => tag;
    }
  }, [ui]);
}

function ChoiceList({options, value, onPick, height, label}: {options: {value: string; label: ReactNode; danger?: boolean}[]; value: string; onPick: (value: string) => void; height: number; label: string}) {
  return (
    <div role="listbox" aria-label={label} className="docs-scrollbar overflow-y-auto rounded-[12px] bg-alt p-4" style={{height}}>
      {options.map(option => (
        <button
          key={option.value}
          type="button"
          role="option"
          aria-selected={option.value === value}
          data-value={option.value}
          className={clsx('flex h-32 w-full items-center px-10 text-left text-sm outline-none', MENU_ROW_RADIUS, option.value === value ? 'bg-selected' : 'hover:bg-hover', option.danger ? 'text-danger' : 'text-main')}
          onClick={() => onPick(option.value)}
        >
          <span className="min-w-0 truncate">{option.label}</span>
        </button>
      ))}
    </div>
  );
}

export function NumberFormatDialog({preset}: {preset?: {type: number}}) {
  const {close} = useDialogContext();
  const engine = useEngine();
  const {trans} = useTrans();
  const languageName = useLanguageNames();
  const [init, setInit] = useState<DialogInit | null>(null);
  const [type, setType] = useState(T.General);
  const [decimals, setDecimals] = useState(2);
  const [separator, setSeparator] = useState(false);
  const [symbol, setSymbol] = useState<number | string | null>(null);
  const [region, setRegion] = useState(0x0409);
  const [options, setOptions] = useState<FormatOption[]>([]);
  const [format, setFormat] = useState('General');
  const [code, setCode] = useState('');
  const [sample, setSample] = useState('');

  useEffect(() => {
    void engine.client.host<DialogInit>('cellFormatDialogInit').then(data => {
      if (!data) return;
      setInit(data);
      const initialType = preset?.type ?? data.type;
      setType(CATEGORIES.some(([value]) => value === initialType) ? initialType : T.Custom);
      setDecimals(preset ? 2 : data.decimals ?? 2);
      setSeparator(!!data.separator);
      setSymbol(data.symbol ?? data.locale);
      setRegion(data.locale);
      setFormat(data.format);
    });
  }, [engine, preset]);

  useEffect(() => {
    if (!init) return;
    let live = true;
    const pick = (list: FormatOption[], fallback?: string) => {
      setOptions(list);
      const keep = list.find(option => option.format === format);
      setFormat(keep ? keep.format : fallback ?? list[0]?.format ?? format);
    };
    if (type === T.General) {
      setOptions([]);
      setFormat('General');
    } else if (type === T.Text) {
      setOptions([]);
      setFormat('@');
    } else if (type === T.Fraction) {
      pick(FRACTIONS.map(([value]) => ({format: value, label: value})));
    } else {
      void engine.client
        .host<{formats: FormatOption[]}>('cellFormatOptions', {
          type,
          decimals: DECIMAL_TYPES.has(type) ? decimals : 0,
          separator: type === T.Number ? separator : false,
          symbol: SYMBOL_TYPES.has(type) ? symbol : type === T.Custom ? init.locale : undefined,
          region,
          current: type === T.Custom ? format : undefined,
        })
        .then(result => live && pick(result?.formats ?? []));
    }
    return () => {
      live = false;
    };
  }, [init, type, decimals, separator, symbol, region]);

  useEffect(() => {
    let live = true;
    void engine.client.host<string>('cellFormatSample', format).then(text => live && setSample(text ?? ''));
    if (type === T.Custom) void engine.client.host<string>('cellFormatToLocal', format).then(text => live && setCode(text ?? format));
    return () => {
      live = false;
    };
  }, [engine, format, type]);

  const applyCode = async (local: string) => {
    setCode(local);
    const parsed = await engine.client.host<string>('cellFormatFromLocal', local);
    if (parsed) setFormat(parsed);
  };

  const listHeight = type === T.Custom ? 224 : NEGATIVE_TYPES.has(type) ? 148 : 260;

  const symbolOptions = useMemo(() => {
    if (!init) return [];
    const named = init.symbols.map(item => ({...item, name: `${item.symbol}${item.tag ? ` ${languageName(item.tag)}` : ''}`}));
    return named.sort((a, b) => a.name.localeCompare(b.name));
  }, [init, languageName]);

  const body = !init ? null : (
    <div className="flex flex-col gap-14">
      {DECIMAL_TYPES.has(type) && (
        <div className="grid grid-cols-2 gap-12">
          <NumberField label={<Trans message="Decimal places" />} value={decimals} min={0} max={30} onChange={setDecimals} />
          {SYMBOL_TYPES.has(type) && (
            <Select
              label={<Trans message="Symbol" />}
              showSearchField
              selectedValue={symbol ?? init.locale}
              onSelectionChange={(next: PrimitiveValue) => setSymbol(typeof next === 'number' || /^\d+$/.test(String(next)) ? Number(next) : String(next))}
            >
              {symbolOptions.map(item => (
                <Option key={String(item.value)} value={item.value}>
                  {item.name}
                </Option>
              ))}
            </Select>
          )}
        </div>
      )}
      {type === T.Number && (
        <Checkbox checked={separator} onChange={event => setSeparator(event.target.checked)}>
          <Trans message="Use thousands separator" />
        </Checkbox>
      )}
      {(type === T.Date || type === T.Time) && (
        <Select label={<Trans message="Locale" />} showSearchField selectedValue={region} onSelectionChange={(next: PrimitiveValue) => setRegion(Number(next))}>
          {init.regions.map(item => (
            <Option key={item.value} value={item.value}>
              {languageName(item.tag) || item.tag}
            </Option>
          ))}
        </Select>
      )}
      {type === T.Custom && (
        <TextField
          label={<Trans message="Format code" />}
          value={code}
          onChange={event => void applyCode(event.target.value)}
          onKeyDown={event => event.stopPropagation()}
          spellCheck={false}
          autoComplete="off"
        />
      )}
      {options.length > 0 && (
        <div className="flex flex-col gap-8">
          <span className="text-sm font-medium text-main">
            {NEGATIVE_TYPES.has(type) ? <Trans message="Negative numbers" /> : type === T.Custom ? <Trans message="Format codes" /> : <Trans message="Type" />}
          </span>
          <ChoiceList
            label={trans(message('Format'))}
            height={listHeight}
            value={format}
            onPick={setFormat}
            options={options.map(option => ({
              value: option.format,
              danger: option.negative,
              label: type === T.Fraction ? <Trans {...(FRACTIONS.find(([value]) => value === option.format)?.[1] ?? message('Custom'))} /> : option.label,
            }))}
          />
        </div>
      )}
      {type === T.Custom && (
        <p className="text-xs text-muted">
          <Trans message="Enter custom formats carefully: they are saved as typed." />
        </p>
      )}
    </div>
  );

  return (
    <Dialog size="w-[640px]">
      <DialogHeader>
        <Trans message="Number format" />
      </DialogHeader>
      <DialogBody>
        <div className="grid h-[440px] grid-cols-[180px_minmax(0,1fr)] gap-20">
          <ChoiceList
            label={trans(message('Category'))}
            height={440}
            value={String(type)}
            onPick={value => setType(Number(value))}
            options={CATEGORIES.map(([value, label]) => ({value: String(value), label: <Trans {...label} />}))}
          />
          <div className="flex min-w-0 flex-col justify-between gap-16">
            {body}
            <div className="flex h-56 flex-shrink-0 flex-col justify-center rounded-[12px] bg-alt px-14">
              <span className="text-xs text-muted">
                <Trans message="Sample" />
              </span>
              <span data-format-sample className="truncate text-sm text-main">
                {sample || ' '}
              </span>
            </div>
          </div>
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" disabled={!init || !format} onClick={() => close({format} satisfies NumberFormatResult)}>
          <Trans message="Apply" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
