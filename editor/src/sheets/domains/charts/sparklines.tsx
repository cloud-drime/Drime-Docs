import {useCallback, useEffect, useState} from 'react';
import {message, type MessageDescriptor, Trans, useTrans} from '../../../i18n';
import {Button, Checkbox, Dialog, DialogBody, DialogFooter, DialogHeader, IconButton, Option, type PrimitiveValue, Select, SegmentedControl, TextField, Tooltip, useDialogContext} from '../../../ui';
import {type EngineHandle, useEngine, useEngineValue} from '../../../engine/engine-context';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {RangeSelectIcon} from '../formula/icons';
import {pickRange, SELECTION_DIALOG} from '../formula/range-picker';
import {usePanelScope} from '../../../shell/panels/panel-header';
import {PanelFrame} from '../../../shell/panels/panel-frame';
import {NumberField} from '../../../shell/number-field';
import {ColorButton} from '../../../shell/color/color-button';
import {chartError, type EngineResult} from './chart-errors';
import {Field} from '../../../charts/chart-options';

const SPARKLINE_TYPE = {line: 0, column: 1, winLoss: 2} as const;
const EMPTY = {span: 0, gap: 1, zero: 2};
const AXIS = {individual: 0, group: 1, custom: 2};

const TYPE_OPTIONS = [
  {value: SPARKLINE_TYPE.line, label: <Trans message="Line" />},
  {value: SPARKLINE_TYPE.column, label: <Trans message="Column" />},
  {value: SPARKLINE_TYPE.winLoss, label: <Trans message="Win/Loss" />},
];

interface SparklineState {
  id: string;
  type: number;
  lineWeight: number;
  high: boolean;
  low: boolean;
  first: boolean;
  last: boolean;
  negative: boolean;
  markers: boolean;
  colors: Record<string, string | null>;
  empty: number;
  hidden: boolean;
  axis: boolean;
  rightToLeft: boolean;
  minAxis: number;
  maxAxis: number;
  manualMin: number | null;
  manualMax: number | null;
  styles: string[];
  style: number;
}

interface SparklineValues {
  type: number;
  source: string;
  destination: string;
}

type SparklineDialogResult = SparklineValues & {pick?: 'source' | 'destination'};

function SparklineDialog({values}: {values?: SparklineValues}) {
  const {close} = useDialogContext();
  const engine = useEngine();
  const {trans} = useTrans();
  const [type, setType] = useState<number>(values?.type ?? SPARKLINE_TYPE.line);
  const [source, setSource] = useState(values?.source ?? '');
  const [destination, setDestination] = useState(values?.destination ?? '');
  const [errors, setErrors] = useState<{source?: string; destination?: string}>({});

  useEffect(() => {
    if (values) return;
    void engine.client.host<{source: string; destination: string}>('sparklineDefaults').then(defaults => {
      if (!defaults) return;
      setSource(defaults.source);
      setDestination(defaults.destination);
    });
  }, [engine, values]);

  const pick = (field: 'source' | 'destination') => (
    <Tooltip label={<Trans message="Select data" />}>
      <IconButton size="xs" aria-label={trans(message('Select data'))} onClick={() => close({type, source, destination, pick: field} satisfies SparklineDialogResult)}>
        <RangeSelectIcon />
      </IconButton>
    </Tooltip>
  );

  const insert = async () => {
    const check = await engine.client.host<{source: string | null; destination: string | null}>('sparklineCheck', source, destination);
    if (check?.source || check?.destination) {
      setErrors({source: check.source ? trans(chartError(check.source)) : undefined, destination: check.destination ? trans(chartError(check.destination)) : undefined});
      return;
    }
    const result = await engine.client.host<EngineResult>('sparklineAdd', type, source, destination);
    if (result && !result.ok) {
      setErrors({destination: trans(chartError(result.error))});
      return;
    }
    close(true);
  };

  return (
    <Dialog size="sm">
      <DialogHeader>
        <Trans message="Insert sparklines" />
      </DialogHeader>
      <DialogBody>
        <div className="flex flex-col gap-16">
          <SegmentedControl<number> aria-label={trans(message('Sparkline type'))} fullWidth options={TYPE_OPTIONS} value={type} onChange={setType} />
          <TextField
            label={<Trans message="Data range" />}
            value={source}
            errorMessage={errors.source}
            spellCheck={false}
            endAdornment={pick('source')}
            onChange={event => {
              setSource(event.target.value);
              setErrors(current => ({...current, source: undefined}));
            }}
          />
          <TextField
            label={<Trans message="Location range" />}
            value={destination}
            errorMessage={errors.destination}
            spellCheck={false}
            endAdornment={pick('destination')}
            onChange={event => {
              setDestination(event.target.value);
              setErrors(current => ({...current, destination: undefined}));
            }}
          />
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="text" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" disabled={!source.trim() || !destination.trim()} onClick={() => void insert()}>
          <Trans message="Insert" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

const FORMAT_TABLE_RANGE = 1;

export async function insertSparklines(engine: EngineHandle) {
  let values: SparklineValues | undefined;
  for (;;) {
    const result = await openEngineDialog<{values?: SparklineValues}, SparklineDialogResult>(engine, SparklineDialog, {values});
    if (!result?.pick) return;
    const {pick, ...rest} = result;
    const picked = await pickRange({
      type: pick === 'source' ? SELECTION_DIALOG.chart : FORMAT_TABLE_RANGE,
      value: rest[pick],
      title: pick === 'source' ? message('Data range') : message('Location range'),
    });
    values = picked === null ? rest : {...rest, [pick]: picked};
  }
}

const POINTS: {key: 'high' | 'low' | 'first' | 'last' | 'negative' | 'markers'; label: MessageDescriptor}[] = [
  {key: 'high', label: message('High point')},
  {key: 'low', label: message('Low point')},
  {key: 'first', label: message('First point')},
  {key: 'last', label: message('Last point')},
  {key: 'negative', label: message('Negative points')},
  {key: 'markers', label: message('Markers')},
];

export function SparklinePanel() {
  const engine = useEngine();
  const scope = usePanelScope();
  const {trans} = useTrans();
  const selection = useEngineValue('cell:charts:selection', args => args[0] as {sparkline?: boolean} | null, null);
  const [state, setState] = useState<SparklineState | null>(null);

  const refresh = useCallback(() => {
    void engine.client.host<SparklineState | null>('sparklineState').then(setState);
  }, [engine]);

  useEffect(() => {
    refresh();
  }, [refresh, selection]);

  useEffect(() => {
    engine.store.set('cell:sparkline:panel', true);
    return () => engine.store.set('cell:sparkline:panel', false);
  }, [engine]);

  const apply = (changes: Record<string, unknown>) =>
    void engine.client.host<SparklineState | null>('sparklineApply', changes).then(next => {
      if (next) setState(next);
    });

  return (
    <PanelFrame
      title={<Trans message="Sparkline" />}
      sections
      onClose={() => {
        scope?.close();
        engine.focus();
      }}
    >
      {!state ? (
        <div className="py-24 text-center text-sm text-muted">
          <Trans message="Select a cell with a sparkline to see its settings" />
        </div>
      ) : (
        <>
          <section className="flex flex-col gap-10">
            <h3 className="text-[13px] font-semibold">
              <Trans message="Type" />
            </h3>
            <SegmentedControl<number> aria-label={trans(message('Sparkline type'))} fullWidth options={TYPE_OPTIONS} value={state.type} onChange={type => apply({type})} />
            {state.type === SPARKLINE_TYPE.line && (
              <Field label={<Trans message="Line weight" />}>
                <NumberField value={state.lineWeight} suffix="pt" min={0.25} max={20} step={0.25} decimals={2} className="w-[96px]" onChange={lineWeight => apply({lineWeight})} />
              </Field>
            )}
            {!!state.styles.length && (
              <div className="flex flex-wrap gap-4">
                {state.styles.map((image, index) => (
                  <button
                    key={index}
                    type="button"
                    aria-label={trans(message('Style :n', {values: {n: String(index + 1)}}))}
                    className={`docs-press flex h-42 w-42 items-center justify-center rounded-lg border outline-none ${index === state.style ? 'border-primary ring-1 ring-primary' : 'border-divider hover:bg-hover'}`}
                    onClick={() => apply({style: index})}
                  >
                    {image ? <img src={image} alt="" className="h-full w-full object-contain" draggable={false} /> : null}
                  </button>
                ))}
              </div>
            )}
          </section>
          <section className="flex flex-col gap-6">
            <h3 className="text-[13px] font-semibold">
              <Trans message="Colors" />
            </h3>
            <Field label={<Trans message="Sparkline color" />}>
              <ColorButton value={state.colors.series ?? null} label={trans(message('Sparkline color'))} onChange={hex => apply({colors: {series: hex}})} />
            </Field>
            {POINTS.filter(point => point.key !== 'markers' || state.type === SPARKLINE_TYPE.line).map(point => (
              <Field
                key={point.key}
                label={
                  <Checkbox checked={state[point.key]} onChange={event => apply({[point.key]: event.target.checked})}>
                    <Trans {...point.label} />
                  </Checkbox>
                }
              >
                <ColorButton value={state.colors[point.key] ?? null} label={trans(point.label)} onChange={hex => apply({colors: {[point.key]: hex}})} />
              </Field>
            ))}
          </section>
          <section className="flex flex-col gap-10">
            <h3 className="text-[13px] font-semibold">
              <Trans message="Axis and data" />
            </h3>
            <Checkbox checked={state.axis} onChange={event => apply({axis: event.target.checked})}>
              <Trans message="Show axis" />
            </Checkbox>
            <Checkbox checked={state.hidden} onChange={event => apply({hidden: event.target.checked})}>
              <Trans message="Show data in hidden rows and columns" />
            </Checkbox>
            <Checkbox checked={state.rightToLeft} onChange={event => apply({rightToLeft: event.target.checked})}>
              <Trans message="Right to left" />
            </Checkbox>
            <Select
              className="w-full"
              label={<Trans message="Show empty cells as" />}
              selectedValue={state.empty}
              onSelectionChange={(value: PrimitiveValue) => apply({empty: Number(value)})}
            >
              <Option value={EMPTY.gap}>{trans(message('Gaps'))}</Option>
              <Option value={EMPTY.zero}>{trans(message('Zero'))}</Option>
              {state.type === SPARKLINE_TYPE.line && <Option value={EMPTY.span}>{trans(message('Connect data points with line'))}</Option>}
            </Select>
            {(['minAxis', 'maxAxis'] as const).map(key => (
              <div key={key} className="flex items-end gap-6">
                <Select
                  className="min-w-0 flex-auto"
                  label={key === 'minAxis' ? <Trans message="Minimum value" /> : <Trans message="Maximum value" />}
                  selectedValue={state[key]}
                  onSelectionChange={(value: PrimitiveValue) => apply({[key]: Number(value)})}
                >
                  <Option value={AXIS.individual}>{trans(message('Automatic for each sparkline'))}</Option>
                  <Option value={AXIS.group}>{trans(message('Same for all sparklines'))}</Option>
                  <Option value={AXIS.custom}>{trans(message('Custom value'))}</Option>
                </Select>
                {state[key] === AXIS.custom && (
                  <NumberField
                    ariaLabel={trans(key === 'minAxis' ? message('Minimum value') : message('Maximum value'))}
                    value={(key === 'minAxis' ? state.manualMin : state.manualMax) ?? 0}
                    step={1}
                    decimals={2}
                    className="w-[96px]"
                    onChange={value => apply(key === 'minAxis' ? {manualMin: value} : {manualMax: value})}
                  />
                )}
              </div>
            ))}
          </section>
          <section>
            <Button variant="outline" className="w-full" onClick={() => void engine.client.host('sparklineClear').then(refresh)}>
              <Trans message="Clear sparklines" />
            </Button>
          </section>
        </>
      )}
    </PanelFrame>
  );
}
