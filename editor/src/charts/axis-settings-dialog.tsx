import {ReactNode, useEffect, useState} from 'react';
import clsx from 'clsx';
import {message, type MessageDescriptor, Trans, useTrans} from '../i18n';
import {Button, Checkbox, Dialog, DialogBody, DialogFooter, DialogHeader, Option, type PrimitiveValue, Select, TextField, useDialogContext} from '../ui';
import {useEngine} from '../engine/engine-context';
import {NumberField} from '../shell/number-field';

const RULE = {auto: 0, fixed: 1};
const CROSSES = {auto: 0, max: 1, value: 2, min: 3};
const TICK = {cross: 0, inside: 1, none: 2, outside: 3};
const LABELS = {high: 0, low: 1, nextTo: 2, none: 3};
const POSITION = {onTicks: 0, betweenTicks: 1};

type Options<T> = {value: T; label: MessageDescriptor}[];

const RULES: Options<number> = [
  {value: RULE.auto, label: message('Auto')},
  {value: RULE.fixed, label: message('Fixed')},
];

const CROSS_RULES: Options<number> = [
  {value: CROSSES.auto, label: message('Auto')},
  {value: CROSSES.value, label: message('Value')},
  {value: CROSSES.min, label: message('Minimum value')},
  {value: CROSSES.max, label: message('Maximum value')},
];

const TICKS: Options<number> = [
  {value: TICK.none, label: message('None')},
  {value: TICK.cross, label: message('Cross')},
  {value: TICK.inside, label: message('Inside')},
  {value: TICK.outside, label: message('Outside')},
];

const LABEL_POSITIONS: Options<number> = [
  {value: LABELS.none, label: message('None')},
  {value: LABELS.low, label: message('Low')},
  {value: LABELS.high, label: message('High')},
  {value: LABELS.nextTo, label: message('Next to axis')},
];

const DISPLAY_UNITS: Options<number> = [
  {value: 0, label: message('None')},
  {value: 3, label: message('Hundreds')},
  {value: 10, label: message('Thousands')},
  {value: 7, label: message('Ten thousands')},
  {value: 4, label: message('Hundred thousands')},
  {value: 5, label: message('Millions')},
  {value: 6, label: message('Ten millions')},
  {value: 2, label: message('Hundred millions')},
  {value: 1, label: message('Billions')},
  {value: 8, label: message('Trillions')},
];

const FORMAT_CODES = ['General', '0', '0.00', '#,##0', '#,##0.00', '0%', '0.00%', '0.00E+00'];

interface AxisFormat {
  code: string;
  linked: boolean;
}

interface AxisBase {
  show: boolean;
  majorTick: number;
  minorTick: number;
  labels: number;
  crossesRule: number;
  crosses: string;
  format: AxisFormat | null;
  radar: boolean;
}

interface ValueAxis extends AxisBase {
  kind: 'value';
  minRule: number;
  min: string;
  maxRule: number;
  max: string;
  units: number;
  majorUnitRule: number | null;
  majorUnit: number | null;
  minorUnitRule: number | null;
  minorUnit: number | null;
  reverse: boolean;
  log: boolean;
  logBase: number;
}

interface CategoryAxis extends AxisBase {
  kind: 'category';
  position: number;
  reverse: boolean;
  tickInterval: number;
  labelDistance: number;
  labelIntervalRule: number;
  labelInterval: number;
}

type ChartAxis = ValueAxis | CategoryAxis;

interface AxesState {
  vertical: ChartAxis[];
  horizontal: ChartAxis[];
}

function Choose<T extends string | number>({label, value, options, disabled, className, onChange}: {label: MessageDescriptor; value: T; options: Options<T>; disabled?: boolean; className?: string; onChange: (value: T) => void}) {
  const {trans} = useTrans();
  return (
    <Select
      className={clsx('min-w-0', className)}
      label={<Trans {...label} />}
      disabled={disabled}
      selectedValue={value}
      onSelectionChange={(next: PrimitiveValue) => {
        const found = options.find(option => String(option.value) === String(next));
        if (found) onChange(found.value);
      }}
    >
      {options.map(option => (
        <Option key={String(option.value)} value={option.value}>
          {trans(option.label)}
        </Option>
      ))}
    </Select>
  );
}

function Pair({children}: {children: ReactNode}) {
  return <div className="grid grid-cols-2 items-end gap-12">{children}</div>;
}

function RuleField({label, rule, value, onRule, onValue}: {label: MessageDescriptor; rule: number; value: string; onRule: (rule: number) => void; onValue: (value: string) => void}) {
  const {trans} = useTrans();
  return (
    <Pair>
      <Choose label={label} value={rule} options={RULES} onChange={onRule} />
      <TextField aria-label={trans(label)} value={value} disabled={rule !== RULE.fixed} spellCheck={false} onChange={event => onValue(event.target.value)} />
    </Pair>
  );
}

function UnitField({label, rule, value, onChange}: {label: MessageDescriptor; rule: number | null; value: number | null; onChange: (rule: number, value: number) => void}) {
  const {trans} = useTrans();
  if (rule === null) return null;
  return (
    <Pair>
      <Choose label={label} value={rule} options={RULES} onChange={next => onChange(next, value ?? 1)} />
      <NumberField ariaLabel={trans(label)} value={value ?? 0} min={0} step={1} decimals={4} disabled={rule !== RULE.fixed} onChange={next => onChange(RULE.fixed, next)} />
    </Pair>
  );
}

function FormatField({format, onChange}: {format: AxisFormat; onChange: (format: AxisFormat) => void}) {
  const {trans} = useTrans();
  const codes = FORMAT_CODES.includes(format.code) ? FORMAT_CODES : [...FORMAT_CODES, format.code];
  return (
    <div className="flex flex-col gap-8">
      <Pair>
        <Select
          className="min-w-0"
          label={<Trans message="Number format" />}
          disabled={format.linked}
          selectedValue={format.code}
          onSelectionChange={(next: PrimitiveValue) => onChange({...format, code: String(next)})}
        >
          {codes.map(code => (
            <Option key={code} value={code}>
              {code === 'General' ? trans(message('General')) : code}
            </Option>
          ))}
        </Select>
        <TextField
          aria-label={trans(message('Format code'))}
          value={format.code}
          disabled={format.linked}
          spellCheck={false}
          onKeyDown={event => event.stopPropagation()}
          onChange={event => onChange({...format, code: event.target.value})}
        />
      </Pair>
      <Checkbox checked={format.linked} onChange={event => onChange({...format, linked: event.target.checked})}>
        <Trans message="Linked to source" />
      </Checkbox>
    </div>
  );
}

function ValueAxisForm({axis, onChange}: {axis: ValueAxis; onChange: (changes: Partial<ValueAxis>) => void}) {
  const {trans} = useTrans();
  return (
    <>
      <RuleField label={message('Minimum value')} rule={axis.minRule} value={axis.min} onRule={minRule => onChange({minRule})} onValue={min => onChange({min})} />
      <RuleField label={message('Maximum value')} rule={axis.maxRule} value={axis.max} onRule={maxRule => onChange({maxRule})} onValue={max => onChange({max})} />
      <UnitField label={message('Major unit')} rule={axis.majorUnitRule} value={axis.majorUnit} onChange={(majorUnitRule, majorUnit) => onChange({majorUnitRule, majorUnit})} />
      <UnitField label={message('Minor unit')} rule={axis.minorUnitRule} value={axis.minorUnit} onChange={(minorUnitRule, minorUnit) => onChange({minorUnitRule, minorUnit})} />
      <Pair>
        <Choose label={message('Axis crosses')} value={axis.crossesRule} options={CROSS_RULES} onChange={crossesRule => onChange({crossesRule})} />
        <TextField aria-label={trans(message('Axis crosses'))} value={axis.crosses} disabled={axis.crossesRule !== CROSSES.value} spellCheck={false} onChange={event => onChange({crosses: event.target.value})} />
      </Pair>
      <Choose label={message('Display units')} value={axis.units} options={DISPLAY_UNITS} onChange={units => onChange({units})} />
      <Checkbox checked={axis.reverse} onChange={event => onChange({reverse: event.target.checked})}>
        <Trans message="Values in reverse order" />
      </Checkbox>
      <div className="flex min-h-34 items-center justify-between gap-12">
        <Checkbox checked={axis.log} onChange={event => onChange({log: event.target.checked})}>
          <Trans message="Logarithmic scale" />
        </Checkbox>
        <NumberField ariaLabel={trans(message('Base'))} value={axis.logBase} min={2} max={1000} disabled={!axis.log} className="w-[96px]" onChange={logBase => onChange({logBase})} />
      </div>
    </>
  );
}

function CategoryAxisForm({axis, onChange}: {axis: CategoryAxis; onChange: (changes: Partial<CategoryAxis>) => void}) {
  const {trans} = useTrans();
  return (
    <>
      <Pair>
        <Choose label={message('Axis crosses')} value={axis.crossesRule} options={CROSS_RULES} onChange={crossesRule => onChange({crossesRule})} />
        <TextField aria-label={trans(message('Axis crosses'))} value={axis.crosses} disabled={axis.crossesRule !== CROSSES.value} spellCheck={false} onChange={event => onChange({crosses: event.target.value})} />
      </Pair>
      <Choose
        label={message('Axis position')}
        value={axis.position}
        options={[
          {value: POSITION.onTicks, label: message('On tick marks')},
          {value: POSITION.betweenTicks, label: message('Between tick marks')},
        ]}
        onChange={position => onChange({position})}
      />
      <Checkbox checked={axis.reverse} onChange={event => onChange({reverse: event.target.checked})}>
        <Trans message="Categories in reverse order" />
      </Checkbox>
      <Pair>
        <NumberField label={<Trans message="Interval between marks" />} value={axis.tickInterval} min={1} max={1000000} onChange={tickInterval => onChange({tickInterval})} />
        <NumberField label={<Trans message="Label distance from axis" />} value={axis.labelDistance} min={0} max={1000} onChange={labelDistance => onChange({labelDistance})} />
      </Pair>
      <Pair>
        <Choose
          label={message('Interval between labels')}
          value={axis.labelIntervalRule}
          options={[
            {value: RULE.auto, label: message('Auto')},
            {value: RULE.fixed, label: message('Manual')},
          ]}
          onChange={labelIntervalRule => onChange({labelIntervalRule})}
        />
        <NumberField ariaLabel={trans(message('Interval between labels'))} value={axis.labelInterval} min={1} max={1000000} disabled={axis.labelIntervalRule !== RULE.fixed} onChange={labelInterval => onChange({labelInterval})} />
      </Pair>
    </>
  );
}

function axisName(group: 'vertical' | 'horizontal', index: number): MessageDescriptor {
  if (group === 'vertical') return index ? message('Secondary vertical axis') : message('Vertical axis');
  return index ? message('Secondary horizontal axis') : message('Horizontal axis');
}

export function AxisSettingsDialog() {
  const {close} = useDialogContext();
  const engine = useEngine();
  const {trans} = useTrans();
  const [axes, setAxes] = useState<AxesState | null>(null);
  const [touched, setTouched] = useState<Record<string, Partial<ChartAxis>>>({});
  const [selected, setSelected] = useState('vertical:0');
  const [error, setError] = useState<MessageDescriptor | null>(null);

  useEffect(() => {
    void engine.client.host<AxesState | null>('chartsAxes').then(state => {
      if (!state) return;
      setAxes(state);
      if (!state.vertical.length && state.horizontal.length) setSelected('horizontal:0');
    });
  }, [engine]);

  const [group, index] = selected.split(':') as ['vertical' | 'horizontal', string];
  const base = axes?.[group][Number(index)];
  const axis = base ? ({...base, ...touched[selected]} as ChartAxis) : null;
  const update = (changes: Partial<ChartAxis>) => {
    setError(null);
    setTouched(current => ({...current, [selected]: {...current[selected], ...changes}}));
  };
  const choices = axes ? (['vertical', 'horizontal'] as const).flatMap(name => axes[name].map((_, i) => ({value: `${name}:${i}`, label: axisName(name, i)}))) : [];

  const apply = async () => {
    if (!axes) return;
    const changes = {vertical: [] as Partial<ChartAxis>[], horizontal: [] as Partial<ChartAxis>[]};
    for (const [key, change] of Object.entries(touched)) {
      const [name, i] = key.split(':') as ['vertical' | 'horizontal', string];
      const full = {...axes[name][Number(i)], ...change} as ChartAxis;
      if (full.kind === 'value' && full.minRule === RULE.fixed && full.maxRule === RULE.fixed && Number(full.min) >= Number(full.max)) {
        setSelected(key);
        setError(message('The minimum must be less than the maximum'));
        return;
      }
      changes[name][Number(i)] = {...change, ...(full.kind === 'value' ? {minRule: full.minRule, min: full.min, maxRule: full.maxRule, max: full.max, logBase: full.logBase} : {}), crossesRule: full.crossesRule, crosses: full.crosses};
    }
    const result = await engine.client.host<{ok: boolean; error: string | null}>('chartsAxesApply', changes);
    if (result && !result.ok) {
      setError(result.error === 'AxisValue' ? message('Enter a valid number') : message('This change could not be applied'));
      return;
    }
    close(true);
  };

  return (
    <Dialog size="w-[520px]">
      <DialogHeader>
        <Trans message="Axis settings" />
      </DialogHeader>
      <DialogBody>
        {!axis ? (
          <div className="py-24 text-center text-sm text-muted">{axes ? <Trans message="This chart has no axes" /> : null}</div>
        ) : (
          <div className="flex flex-col gap-14" data-chart-axis-dialog={axis.kind}>
            {choices.length > 1 && <Choose label={message('Axis')} value={selected} options={choices} onChange={setSelected} />}
            <Checkbox checked={axis.show} onChange={event => update({show: event.target.checked})}>
              <Trans message="Show axis" />
            </Checkbox>
            {axis.kind === 'value' ? <ValueAxisForm axis={axis} onChange={update} /> : <CategoryAxisForm axis={axis} onChange={update} />}
            <Pair>
              <Choose label={message('Major tick marks')} value={axis.majorTick} options={TICKS} onChange={majorTick => update({majorTick})} />
              <Choose label={message('Minor tick marks')} value={axis.minorTick} options={TICKS} onChange={minorTick => update({minorTick})} />
            </Pair>
            <Choose label={message('Label position')} value={axis.labels} options={LABEL_POSITIONS} onChange={labels => update({labels})} />
            {axis.format && <FormatField format={axis.format} onChange={format => update({format})} />}
            {error && (
              <p role="alert" className="text-sm text-danger">
                {trans(error)}
              </p>
            )}
          </div>
        )}
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" disabled={!axis} onClick={() => void apply()}>
          <Trans message="Apply" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
