import {type KeyboardEvent, ReactNode, useEffect, useMemo, useRef, useState} from 'react';
import clsx from 'clsx';
import {BoldIcon, ItalicIcon, StrikethroughIcon, SwapIcon, UnderlineIcon} from '@drime-docs/icons';
import {message, type MessageDescriptor, Trans, useTrans} from '../../../../i18n';
import {Button, Checkbox, Dialog, DialogBody, DialogFooter, DialogHeader, DialogTrigger, Option, type PrimitiveValue, Select, TextField, Tooltip, useDialogContext} from '../../../../ui';
import {useEngine} from '../../../../engine/engine-context';
import {ColorButton} from '../../../../shell/color/color-button';
import {NumberField} from '../../../../shell/number-field';
import {OfficePopoverSurface} from '../../../../shell/toolbar/office-popover-surface';
import {BORDER_STYLES, LineSample} from '../border-panel';
import {AVERAGE_RULES, BLANK_RULES, type Category, CF, DATE_RULES, DUPLICATE_RULES, OP, OPERATORS, type RuleData, type RuleFormat, TEXT_RULES, type ValuePoint} from './model';
import {
  averageFields,
  averageSubtype,
  BAR_AXIS,
  BAR_DIRECTION,
  CATEGORIES,
  categoryOf,
  CFVO,
  defaultBar,
  defaultScale,
  defaultValueFor,
  ERROR_MESSAGES,
  NO_ICONS,
  TOP_RULES,
  VALUE_TYPES,
} from './editor-model';
import {type CfIcons, useCfIcons, useCfPalette} from './cf-data';

export interface RulePreset {
  category: Category;
  subtype?: number | string;
  percent?: boolean;
}

const FORMAT_CATEGORIES = new Set<Category>(['value', 'top', 'average', 'text', 'date', 'blank', 'duplicate', 'formula']);

const NUMBER_TYPES: {value: number; label: MessageDescriptor}[] = [
  {value: 0, label: message('General')},
  {value: 1, label: message('Number')},
  {value: 2, label: message('Scientific')},
  {value: 3, label: message('Accounting')},
  {value: 4, label: message('Currency')},
  {value: 5, label: message('Date')},
  {value: 7, label: message('Time')},
  {value: 8, label: message('Percentage')},
  {value: 9, label: message('Fraction')},
  {value: 10, label: message('Text')},
];

const BORDER_CHOICES: {value: string; label: MessageDescriptor}[] = [
  {value: 'none', label: message('No borders')},
  {value: 'outer', label: message('Outside borders')},
  {value: 'all', label: message('All borders')},
  {value: 'top', label: message('Top border')},
  {value: 'bottom', label: message('Bottom border')},
  {value: 'left', label: message('Left border')},
  {value: 'right', label: message('Right border')},
  {value: 'diagonal-down', label: message('Diagonal down border')},
  {value: 'diagonal-up', label: message('Diagonal up border')},
];

function typeFor(category: Category, subtype: number | string | undefined): number {
  switch (category) {
    case 'value':
      return CF.cellIs;
    case 'top':
      return CF.top10;
    case 'average':
      return CF.aboveAverage;
    case 'text':
      return typeof subtype === 'number' ? subtype : CF.containsText;
    case 'date':
      return CF.timePeriod;
    case 'blank':
      return typeof subtype === 'number' ? subtype : CF.containsBlanks;
    case 'duplicate':
      return typeof subtype === 'number' ? subtype : CF.duplicateValues;
    case 'scale2':
    case 'scale3':
      return CF.colorScale;
    case 'bar':
      return CF.dataBar;
    case 'icons':
      return CF.iconSet;
    default:
      return CF.expression;
  }
}

function SelectField<T extends PrimitiveValue>({label, value, options, onChange, disabled}: {label: ReactNode; value: T; options: {value: T; label: MessageDescriptor | string}[]; onChange: (value: T) => void; disabled?: boolean}) {
  return (
    <Select label={label} selectedValue={value} disabled={disabled} onSelectionChange={next => onChange(next as T)}>
      {options.map(option => (
        <Option key={String(option.value)} value={option.value}>
          {typeof option.label === 'string' ? option.label : <Trans {...option.label} />}
        </Option>
      ))}
    </Select>
  );
}

function ToggleIcon({label, pressed, onToggle, children}: {label: MessageDescriptor; pressed: boolean; onToggle: () => void; children: ReactNode}) {
  const {trans} = useTrans();
  return (
    <Tooltip label={<Trans {...label} />}>
      <button
        type="button"
        aria-label={trans(label)}
        aria-pressed={pressed}
        className={clsx('docs-press flex h-36 w-36 items-center justify-center rounded-[10px] text-main outline-none', pressed ? 'bg-selected' : 'hover:bg-hover')}
        onClick={onToggle}
      >
        {children}
      </button>
    </Tooltip>
  );
}

function PointRow({
  label,
  point,
  types,
  middle,
  index,
  onChange,
  color,
}: {
  label: ReactNode;
  point: ValuePoint;
  types: {value: number; label: MessageDescriptor}[];
  middle?: boolean;
  index: number;
  onChange: (point: ValuePoint) => void;
  color?: boolean;
}) {
  const fixed = point.type === CFVO.minimum || point.type === CFVO.maximum || point.type === CFVO.autoMin || point.type === CFVO.autoMax;
  const {trans} = useTrans();
  return (
    <div className={clsx('grid items-end gap-10', color ? 'grid-cols-[1fr_1fr_auto]' : 'grid-cols-2')}>
      <SelectField label={label} value={point.type} options={types} onChange={type => onChange({...point, type, value: defaultValueFor(type, index, !!middle)})} />
      <TextField aria-label={trans(message('Value'))} value={fixed ? '' : point.value} disabled={fixed} onChange={event => onChange({...point, value: event.target.value})} onKeyDown={event => event.stopPropagation()} />
      {color && <ColorButton label={<Trans message="Color" />} value={point.color ?? '#000000'} onChange={hex => onChange({...point, color: hex})} />}
    </div>
  );
}

function IconChooser({icons, value, onPick}: {icons: CfIcons; value: number; onPick: (icon: number) => void}) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  const {trans} = useTrans();
  return (
    <DialogTrigger type="popover" placement="bottom-start" offset={6} isOpen={open} onOpenChange={setOpen} triggerRef={anchor} moveFocusToDialog={false}>
      <button ref={anchor} type="button" aria-label={trans(message('Icon'))} className="flex h-40 w-56 items-center justify-center gap-4 rounded-[12px] bg-alt outline-none hover:bg-hover">
        {value > 0 ? <img src={icons.images[value - 1]} alt="" className="h-16 w-16" /> : <span className="text-xs text-muted">—</span>}
      </button>
      <OfficePopoverSurface width={244}>
        <div className="flex flex-col gap-6 p-4">
          <button
            type="button"
            className="h-32 rounded-[10px] px-8 text-left text-sm text-main hover:bg-hover"
            onClick={() => {
              onPick(-1);
              setOpen(false);
            }}
          >
            <Trans message="No icon" />
          </button>
          <div className="grid grid-cols-8 gap-2">
            {icons.images.map((image, index) => (
              <button
                key={index}
                type="button"
                aria-pressed={index + 1 === value}
                className={clsx('flex h-26 w-26 items-center justify-center rounded-[8px] outline-none', index + 1 === value ? 'bg-selected' : 'hover:bg-hover')}
                onClick={() => {
                  onPick(index + 1);
                  setOpen(false);
                }}
              >
                <img src={image} alt="" className="h-16 w-16" />
              </button>
            ))}
          </div>
        </div>
      </OfficePopoverSurface>
    </DialogTrigger>
  );
}

function iconNumbers(icons: CfIcons, set: number, custom: {set: number; id: number}[] | null, count: number) {
  if (custom && custom.length) return custom.map(item => (item.set === NO_ICONS ? -1 : icons.sets[item.set]?.[item.id] ?? -1));
  return (icons.sets[set] ?? []).slice(0, count);
}

function customFromNumbers(icons: CfIcons, numbers: number[]) {
  return numbers.map(number => {
    if (number < 0) return {set: NO_ICONS, id: 0};
    for (let set = 0; set < icons.sets.length; set++) {
      const id = icons.sets[set].indexOf(number);
      if (id >= 0) return {set, id};
    }
    return {set: NO_ICONS, id: 0};
  });
}

export function RuleEditorDialog({initial, preset}: {initial?: RuleData | null; preset?: RulePreset}) {
  const {close} = useDialogContext();
  const engine = useEngine();
  const {trans} = useTrans();
  const icons = useCfIcons();
  const palette = useCfPalette();
  const editing = !!initial;

  const [rule, setRule] = useState<RuleData>(() => initial ?? {type: typeFor(preset?.category ?? 'value', preset?.subtype)});
  const [category, setCategory] = useState<Category>(() => (initial ? categoryOf(initial) : preset?.category ?? 'value'));
  const [format, setFormat] = useState<RuleFormat>(() => initial?.format ?? {});
  const [formatTouched, setFormatTouched] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const patch = (next: Partial<RuleData>) => setRule(current => ({...current, ...next}));
  const patchFormat = (next: RuleFormat) => {
    setFormatTouched(true);
    setFormat(current => ({...current, clear: undefined, fresh: current.clear || current.fresh, ...next}));
  };

  useEffect(() => {
    if (initial || !palette) return;
    const sub = preset?.subtype;
    const base: Partial<RuleData> = {};
    if (category === 'value') Object.assign(base, {operator: typeof sub === 'number' ? sub : OP.greaterThan, value1: '', value2: ''});
    if (category === 'top') Object.assign(base, {bottom: sub === 1, percent: !!preset?.percent, rank: 10});
    if (category === 'average') Object.assign(base, averageFields(typeof sub === 'number' ? sub : 0));
    if (category === 'date') Object.assign(base, {period: typeof sub === 'string' ? sub : 'yesterday'});
    if (category === 'text') Object.assign(base, {text: ''});
    if (category === 'formula') Object.assign(base, {value1: ''});
    patch(base);
    if (FORMAT_CATEGORIES.has(category)) {
      const first = palette.highlight[0];
      setFormat({fresh: true, fontColor: first?.fontColor ?? null, fillColor: first?.fillColor ?? null});
      setFormatTouched(true);
    }
  }, [palette]);

  const switchCategory = (next: Category) => {
    setCategory(next);
    setError(null);
    const type = typeFor(next, undefined);
    const base: RuleData = {...rule, type};
    if (next === 'value') Object.assign(base, {operator: rule.operator ?? OP.greaterThan, value1: rule.value1 ?? '', value2: rule.value2 ?? ''});
    if (next === 'top') Object.assign(base, {bottom: !!rule.bottom, percent: !!rule.percent, rank: rule.rank ?? 10});
    if (next === 'average') Object.assign(base, averageFields(0));
    if (next === 'date') Object.assign(base, {period: rule.period ?? 'yesterday'});
    if (next === 'text') Object.assign(base, {text: rule.text ?? ''});
    if (next === 'formula') Object.assign(base, {value1: rule.value1 ?? ''});
    if (next === 'scale2' || next === 'scale3') base.scale = defaultScale(next === 'scale2' ? 2 : 3, palette?.scale ?? {low: '#D96E92', mid: '#FFDE59', high: '#50C48A'});
    if (next === 'bar') base.bar = rule.bar ?? defaultBar(palette?.bar ?? '#05AB58', palette?.negative ?? '#C83063');
    if (next === 'icons' && icons) base.icons = {set: 3, reverse: false, showValue: true, points: icons.presets[3].map(point => ({...point, gte: true})), custom: null};
    setRule(base);
  };

  const outgoing = useMemo<RuleData>(() => {
    const data: RuleData = {...rule, type: rule.type};
    delete data.preview;
    if (FORMAT_CATEGORIES.has(category)) data.format = formatTouched ? {...format, fresh: format.fresh || !editing} : undefined;
    else delete data.format;
    return data;
  }, [rule, category, format, formatTouched, editing]);

  useEffect(() => {
    let live = true;
    const timer = window.setTimeout(() => {
      const draft = {...outgoing, format: FORMAT_CATEGORIES.has(category) ? format : undefined};
      void engine.client.host<string | null>('cellCfPreview', draft).then(image => live && setPreview(image ?? null));
    }, 120);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [engine, outgoing, category, format]);

  const validate = async (): Promise<string | null> => {
    const empty = (value: unknown) => value === undefined || value === null || String(value).trim() === '';
    switch (category) {
      case 'value': {
        if (empty(rule.value1)) return 'empty';
        const pair = rule.operator === OP.between || rule.operator === OP.notBetween;
        if (pair && empty(rule.value2)) return 'empty';
        const result = await engine.client.host<{error: string} | null>('cellCfValidate', CF.cellIs, pair ? [[rule.value1], [rule.value2]] : [[rule.value1]]);
        return result?.error ?? null;
      }
      case 'text':
      case 'formula': {
        const value = category === 'text' ? rule.text : rule.value1;
        if (empty(value)) return 'empty';
        const result = await engine.client.host<{error: string} | null>('cellCfValidate', category === 'text' ? CF.containsText : CF.expression, [[value]]);
        return result?.error ?? null;
      }
      case 'top': {
        const result = await engine.client.host<{error: string} | null>('cellCfValidate', CF.top10, [[rule.rank ?? 10, !!rule.percent]]);
        return result?.error ?? null;
      }
      case 'scale2':
      case 'scale3': {
        const points = rule.scale ?? [];
        if (points.some(point => point.type !== CFVO.minimum && point.type !== CFVO.maximum && empty(point.value))) return 'empty';
        const result = await engine.client.host<{error: string} | null>('cellCfValidate', CF.colorScale, points.map(point => [point.value, point.type]));
        return result?.error ?? null;
      }
      case 'bar': {
        const points = rule.bar ? [rule.bar.min, rule.bar.max] : [];
        const fixed = (type: number) => type === CFVO.minimum || type === CFVO.maximum || type === CFVO.autoMin || type === CFVO.autoMax;
        if (points.some(point => !fixed(point.type) && empty(point.value))) return 'empty';
        const result = await engine.client.host<{error: string} | null>('cellCfValidate', CF.dataBar, points.map(point => [point.value, point.type]));
        return result?.error ?? null;
      }
      case 'icons': {
        const points = rule.icons?.points ?? [];
        if (points.some(point => empty(point.value))) return 'empty';
        const result = await engine.client.host<{error: string} | null>('cellCfValidate', CF.iconSet, points.map(point => [point.value, point.type]));
        return result?.error ?? null;
      }
      default:
        return null;
    }
  };

  const submit = async () => {
    const problem = await validate();
    if (problem) {
      setError(problem);
      return;
    }
    close(outgoing);
  };

  const ruleSelect = (() => {
    switch (category) {
      case 'value':
        return <SelectField label={<Trans message="Rule" />} value={rule.operator ?? OP.greaterThan} options={OPERATORS} onChange={operator => patch({operator})} />;
      case 'top':
        return <SelectField label={<Trans message="Rule" />} value={rule.bottom ? 1 : 0} options={TOP_RULES} onChange={value => patch({bottom: value === 1})} />;
      case 'average':
        return <SelectField label={<Trans message="Rule" />} value={averageSubtype(rule)} options={AVERAGE_RULES} onChange={value => patch(averageFields(value))} />;
      case 'text':
        return <SelectField label={<Trans message="Rule" />} value={rule.type} options={TEXT_RULES} onChange={type => patch({type})} />;
      case 'date':
        return <SelectField label={<Trans message="Rule" />} value={rule.period ?? 'yesterday'} options={DATE_RULES} onChange={period => patch({period})} />;
      case 'blank':
        return <SelectField label={<Trans message="Rule" />} value={rule.type} options={BLANK_RULES} onChange={type => patch({type})} />;
      case 'duplicate':
        return <SelectField label={<Trans message="Rule" />} value={rule.type} options={DUPLICATE_RULES} onChange={type => patch({type})} />;
      default:
        return null;
    }
  })();

  const stopKeys = (event: KeyboardEvent) => event.stopPropagation();

  const condition = (() => {
    switch (category) {
      case 'value': {
        const pair = rule.operator === OP.between || rule.operator === OP.notBetween;
        return (
          <div className="grid grid-cols-2 gap-10">
            <TextField label={<Trans message="Value" />} value={rule.value1 ?? ''} onChange={event => patch({value1: event.target.value})} onKeyDown={stopKeys} placeholder="=A1" />
            {pair && <TextField label={<Trans message="And" />} value={rule.value2 ?? ''} onChange={event => patch({value2: event.target.value})} onKeyDown={stopKeys} />}
          </div>
        );
      }
      case 'top':
        return (
          <div className="grid grid-cols-2 gap-10">
            <NumberField label={<Trans message="Rank" />} value={rule.rank ?? 10} min={rule.percent ? 0 : 1} max={rule.percent ? 100 : 1000} onChange={rank => patch({rank})} />
            <SelectField
              label={<Trans message="Unit" />}
              value={rule.percent ? 1 : 0}
              options={[
                {value: 0, label: message('Items')},
                {value: 1, label: message('Percent')},
              ]}
              onChange={value => patch({percent: value === 1})}
            />
          </div>
        );
      case 'text':
        return <TextField label={<Trans message="Text" />} value={rule.text ?? ''} onChange={event => patch({text: event.target.value})} onKeyDown={stopKeys} />;
      case 'formula':
        return <TextField label={<Trans message="Formula" />} value={rule.value1 ?? ''} onChange={event => patch({value1: event.target.value})} onKeyDown={stopKeys} placeholder="=$A1>100" />;
      case 'scale2':
      case 'scale3': {
        const points = rule.scale ?? [];
        const three = points.length === 3;
        const names = three ? [message('Minimum'), message('Midpoint'), message('Maximum')] : [message('Minimum'), message('Maximum')];
        return (
          <div className="flex flex-col gap-10">
            {points.map((point, index) => {
              const edge = index === 0 ? [{value: CFVO.minimum, label: message('Lowest value')}] : index === points.length - 1 ? [{value: CFVO.maximum, label: message('Highest value')}] : [];
              return (
                <PointRow
                  key={index}
                  index={index}
                  middle={three && index === 1}
                  label={<Trans {...names[index]} />}
                  point={point}
                  types={[...edge, ...VALUE_TYPES]}
                  color
                  onChange={next => patch({scale: points.map((item, at) => (at === index ? next : item))})}
                />
              );
            })}
          </div>
        );
      }
      case 'bar':
        return rule.bar ? <BarSettingsFields bar={rule.bar} onChange={bar => patch({bar})} /> : null;
      case 'icons':
        return rule.icons && icons ? <IconSettingsFields settings={rule.icons} icons={icons} onChange={settings => patch({icons: settings})} /> : null;
      default:
        return null;
    }
  })();

  const formatSection = FORMAT_CATEGORIES.has(category) && (
    <div className="flex flex-col gap-10">
      <span className="text-sm font-medium text-main">
        <Trans message="Format" />
      </span>
      <div className="flex flex-wrap items-center gap-4">
        <Select
          aria-label={trans(message('Format presets'))}
          placeholder={<Trans message="Presets" />}
          selectedValue={null}
          onSelectionChange={value => {
            const presetFormat = palette?.highlight[Number(value)];
            if (!presetFormat) return;
            patchFormat({
              fresh: true,
              bold: undefined,
              italic: undefined,
              underline: undefined,
              strikeout: undefined,
              fontColor: presetFormat.fontColor,
              fillColor: presetFormat.fillColor,
              border: presetFormat.borderColor ? {preset: 'outer', style: 'Thin', color: presetFormat.borderColor} : undefined,
            });
          }}
          className="w-[168px]"
        >
          {(palette?.highlight ?? []).map((item, index) => (
            <Option key={index} value={index}>
              <span className="flex h-24 w-full items-center justify-center rounded-[6px] text-xs" style={{background: item.fillColor ?? '#ffffff', color: item.fontColor ?? 'transparent', boxShadow: item.borderColor ? `inset 0 0 0 1px ${item.borderColor}` : undefined}}>
                AaBbCc
              </span>
            </Option>
          ))}
        </Select>
        <ToggleIcon label={message('Bold')} pressed={!!format.bold} onToggle={() => patchFormat({bold: !format.bold})}>
          <BoldIcon size="sm" />
        </ToggleIcon>
        <ToggleIcon label={message('Italic')} pressed={!!format.italic} onToggle={() => patchFormat({italic: !format.italic})}>
          <ItalicIcon size="sm" />
        </ToggleIcon>
        <ToggleIcon label={message('Underline')} pressed={!!format.underline} onToggle={() => patchFormat({underline: !format.underline})}>
          <UnderlineIcon size="sm" />
        </ToggleIcon>
        <ToggleIcon label={message('Strikethrough')} pressed={!!format.strikeout} onToggle={() => patchFormat({strikeout: !format.strikeout})}>
          <StrikethroughIcon size="sm" />
        </ToggleIcon>
        <ColorButton label={<Trans message="Text color" />} value={format.fontColor ?? null} empty={[{kind: 'auto', label: <Trans message="Automatic" />, active: !format.fontColor, onPick: () => patchFormat({fontColor: null})}]} onChange={hex => patchFormat({fontColor: hex})} />
        <ColorButton label={<Trans message="Fill color" />} value={format.fillColor ?? null} empty={[{kind: 'none', label: <Trans message="No fill" />, active: !format.fillColor, onPick: () => patchFormat({fillColor: null})}]} onChange={hex => patchFormat({fillColor: hex})} />
      </div>
      <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-10">
        <SelectField
          label={<Trans message="Borders" />}
          value={format.border?.preset ?? 'none'}
          options={BORDER_CHOICES}
          onChange={preset => patchFormat({border: preset === 'none' ? null : {preset, style: format.border?.style ?? 'Thin', color: format.border?.color ?? null}})}
        />
        <Select
          label={<Trans message="Line style" />}
          disabled={!format.border}
          selectedValue={format.border?.style ?? 'Thin'}
          onSelectionChange={style => format.border && patchFormat({border: {...format.border, style: String(style)}})}
        >
          {BORDER_STYLES.map(item => (
            <Option key={item.id} value={item.id}>
              <LineSample style={item.id} width={80} />
            </Option>
          ))}
        </Select>
        <ColorButton label={<Trans message="Border color" />} disabled={!format.border} value={format.border?.color ?? '#000000'} onChange={hex => format.border && patchFormat({border: {...format.border, color: hex}})} />
      </div>
      <div className="grid grid-cols-[1fr_auto] items-end gap-10">
        <SelectField
          label={<Trans message="Number format" />}
          value={format.numFormat?.type ?? format.numType ?? 0}
          options={NUMBER_TYPES}
          onChange={type => patchFormat({numFormat: {type, decimals: type === 1 || type === 3 || type === 4 || type === 8 || type === 2 ? 2 : 0, separator: type === 1}})}
        />
        <Button variant="text" onClick={() => {
          setFormatTouched(true);
          setFormat({clear: true});
        }}>
          <Trans message="Clear format" />
        </Button>
      </div>
    </div>
  );

  return (
    <Dialog size="w-[640px]">
      <DialogHeader>{editing ? <Trans message="Edit rule" /> : <Trans message="New rule" />}</DialogHeader>
      <DialogBody>
        <div className="docs-scrollbar -m-4 flex h-[508px] flex-col gap-16 overflow-y-auto p-4 pr-8">
          <div className="grid grid-cols-2 gap-10">
            <SelectField label={<Trans message="Format cells if" />} value={category} options={CATEGORIES.map(item => ({value: item.id, label: item.label}))} onChange={switchCategory} />
            {ruleSelect}
          </div>
          {condition}
          {formatSection}
          <div className="flex flex-col gap-8">
            <span className="text-sm font-medium text-main">
              <Trans message="Preview" />
            </span>
            <div className="flex h-48 items-center justify-center rounded-[12px] bg-alt" data-cf-preview>
              {preview ? <img src={preview} alt="" className="max-h-[32px]" /> : category === 'icons' && rule.icons && icons ? <IconPreview icons={icons} settings={rule.icons} /> : null}
            </div>
          </div>
          {error && (
            <p role="alert" className="text-sm text-danger">
              <Trans {...(ERROR_MESSAGES[error] ?? ERROR_MESSAGES.invalid)} />
            </p>
          )}
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" onClick={() => void submit()}>
          {editing ? <Trans message="Save rule" /> : <Trans message="Add rule" />}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

function IconPreview({icons, settings}: {icons: CfIcons; settings: NonNullable<RuleData['icons']>}) {
  const numbers = iconNumbers(icons, settings.set, settings.custom, settings.points.length);
  const ordered = settings.reverse ? [...numbers].reverse() : numbers;
  return (
    <div className="flex items-center gap-6">
      {ordered.map((number, index) => (number > 0 ? <img key={index} src={icons.images[number - 1]} alt="" className="h-16 w-16" /> : <span key={index} className="h-16 w-16" />))}
    </div>
  );
}

function BarSettingsFields({bar, onChange}: {bar: NonNullable<RuleData['bar']>; onChange: (bar: NonNullable<RuleData['bar']>) => void}) {
  const set = (next: Partial<typeof bar>) => onChange({...bar, ...next});
  return (
    <div className="flex flex-col gap-12">
      <PointRow index={0} label={<Trans message="Shortest bar" />} point={bar.min} types={[{value: CFVO.minimum, label: message('Lowest value')}, ...VALUE_TYPES, {value: CFVO.autoMin, label: message('Automatic')}]} onChange={min => set({min})} />
      <PointRow index={1} label={<Trans message="Longest bar" />} point={bar.max} types={[{value: CFVO.maximum, label: message('Highest value')}, ...VALUE_TYPES, {value: CFVO.autoMax, label: message('Automatic')}]} onChange={max => set({max})} />
      <div className="grid grid-cols-[1fr_auto_auto] items-end gap-10">
        <SelectField
          label={<Trans message="Fill" />}
          value={bar.gradient ? 1 : 0}
          options={[
            {value: 0, label: message('Solid')},
            {value: 1, label: message('Gradient')},
          ]}
          onChange={value => set({gradient: value === 1})}
        />
        <ColorButton label={<Trans message="Positive bar" />} value={bar.color} onChange={color => set({color})} />
        <ColorButton label={<Trans message="Negative bar" />} disabled={bar.negativeSame} value={bar.negativeColor} onChange={negativeColor => set({negativeColor})} />
      </div>
      <Checkbox checked={bar.negativeSame} onChange={event => set({negativeSame: event.target.checked})}>
        <Trans message="Negative bars use the positive color" />
      </Checkbox>
      <div className="grid grid-cols-[1fr_auto_auto] items-end gap-10">
        <SelectField
          label={<Trans message="Border" />}
          value={bar.border ? 1 : 0}
          options={[
            {value: 0, label: message('None')},
            {value: 1, label: message('Solid')},
          ]}
          onChange={value => set({border: value ? bar.border ?? bar.color : null, negativeBorder: value ? bar.negativeBorder ?? bar.negativeColor : null})}
        />
        <ColorButton label={<Trans message="Positive border" />} disabled={!bar.border} value={bar.border ?? bar.color} onChange={border => set({border})} />
        <ColorButton label={<Trans message="Negative border" />} disabled={!bar.border || bar.negativeBorderSame} value={bar.negativeBorder ?? bar.negativeColor} onChange={negativeBorder => set({negativeBorder})} />
      </div>
      <Checkbox checked={bar.negativeBorderSame} disabled={!bar.border} onChange={event => set({negativeBorderSame: event.target.checked})}>
        <Trans message="Negative borders use the positive color" />
      </Checkbox>
      <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-10">
        <SelectField
          label={<Trans message="Bar direction" />}
          value={bar.direction}
          options={[
            {value: BAR_DIRECTION.context, label: message('Context')},
            {value: BAR_DIRECTION.leftToRight, label: message('Left to right')},
            {value: BAR_DIRECTION.rightToLeft, label: message('Right to left')},
          ]}
          onChange={direction => set({direction})}
        />
        <SelectField
          label={<Trans message="Axis position" />}
          value={bar.axis}
          options={[
            {value: BAR_AXIS.automatic, label: message('Automatic')},
            {value: BAR_AXIS.middle, label: message('Cell midpoint')},
            {value: BAR_AXIS.none, label: message('None')},
          ]}
          onChange={axis => set({axis})}
        />
        <ColorButton label={<Trans message="Axis color" />} disabled={bar.axis === BAR_AXIS.none} value={bar.axisColor} onChange={axisColor => set({axisColor})} />
      </div>
      <Checkbox checked={!bar.showValue} onChange={event => set({showValue: !event.target.checked})}>
        <Trans message="Show bar only" />
      </Checkbox>
    </div>
  );
}

function IconSettingsFields({settings, icons, onChange}: {settings: NonNullable<RuleData['icons']>; icons: CfIcons; onChange: (settings: NonNullable<RuleData['icons']>) => void}) {
  const {trans} = useTrans();
  const count = settings.points.length;
  const numbers = iconNumbers(icons, settings.set, settings.custom, count);
  const shown = settings.reverse ? [...numbers].reverse() : numbers;
  const setPreset = (set: number) => onChange({...settings, set, custom: null, points: icons.presets[set].map(point => ({...point, gte: true}))});
  const setIcon = (row: number, icon: number) => {
    const next = [...shown];
    next[row] = icon;
    const stored = settings.reverse ? [...next].reverse() : next;
    onChange({...settings, custom: customFromNumbers(icons, stored)});
  };
  const rows = Array.from({length: count}, (_, index) => count - 1 - index);
  return (
    <div className="flex flex-col gap-12">
      <div className="grid grid-cols-[1fr_auto] items-end gap-10">
        <Select label={<Trans message="Icon style" />} selectedValue={settings.custom ? -1 : settings.set} onSelectionChange={value => Number(value) >= 0 && setPreset(Number(value))}>
          {[
            ...(settings.custom
              ? [
                  <Option key={-1} value={-1}>
                    <Trans message="Custom" />
                  </Option>,
                ]
              : []),
            ...icons.sets.map((set, index) =>
              index === NO_ICONS ? null : (
                <Option key={index} value={index}>
                  <span className="flex items-center gap-4">
                    {set.map(number => (
                      <img key={number} src={icons.images[number - 1]} alt="" className="h-16 w-16" />
                    ))}
                  </span>
                </Option>
              ),
            ),
          ]}
        </Select>
        <Tooltip label={<Trans message="Reverse icon order" />}>
          <button type="button" aria-label={trans(message('Reverse icon order'))} className="flex h-40 w-40 items-center justify-center rounded-[12px] bg-alt hover:bg-hover" onClick={() => onChange({...settings, reverse: !settings.reverse})}>
            <SwapIcon size="sm" />
          </button>
        </Tooltip>
      </div>
      <Checkbox checked={!settings.showValue} onChange={event => onChange({...settings, showValue: !event.target.checked})}>
        <Trans message="Show icon only" />
      </Checkbox>
      <div className="flex flex-col gap-8">
        {rows.map((pointIndex, rowIndex) => {
          const point = settings.points[pointIndex];
          const last = pointIndex === 0;
          return (
            <div key={pointIndex} className="grid grid-cols-[auto_88px_1fr_1fr] items-center gap-10">
              <IconChooser icons={icons} value={shown[shown.length - 1 - rowIndex] ?? -1} onPick={icon => setIcon(shown.length - 1 - rowIndex, icon)} />
              {last ? (
                <span className="col-span-3 text-sm text-muted">
                  <Trans message="Otherwise" />
                </span>
              ) : (
                <>
                  <Select
                    aria-label={trans(message('Operator'))}
                    selectedValue={point.gte === false ? 'gt' : 'gte'}
                    onSelectionChange={value => onChange({...settings, points: settings.points.map((item, at) => (at === pointIndex ? {...item, gte: value === 'gte'} : item))})}
                  >
                    <Option value="gte">{'>='}</Option>
                    <Option value="gt">{'>'}</Option>
                  </Select>
                  <TextField
                    aria-label={trans(message('Value'))}
                    value={point.value}
                    onKeyDown={event => event.stopPropagation()}
                    onChange={event => onChange({...settings, points: settings.points.map((item, at) => (at === pointIndex ? {...item, value: event.target.value} : item))})}
                  />
                  <SelectField
                    label={null}
                    value={point.type}
                    options={VALUE_TYPES}
                    onChange={type => onChange({...settings, points: settings.points.map((item, at) => (at === pointIndex ? {...item, type, value: defaultValueFor(type, pointIndex, false)} : item))})}
                  />
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
