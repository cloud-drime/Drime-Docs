import {useEffect, useState} from 'react';
import clsx from 'clsx';
import {message, type MessageDescriptor, Trans, useTrans} from '../../../i18n';
import {Button, Checkbox, Dialog, DialogBody, DialogFooter, DialogHeader, Option, type PrimitiveValue, Select, useDialogContext} from '../../../ui';
import {useEngine} from '../../../engine/engine-context';
import {ALL_CHART_TYPES, CHART, ChartGlyph, chartTypeEntry, COMBO_CHART_TYPES} from '../../../charts';
import {chartError, type EngineResult} from './chart-errors';

export {AxisSettingsDialog} from '../../../charts/axis-settings-dialog';

interface ComboSeries {
  name: string;
  type: number;
  secondary: boolean;
  canSecondary: boolean;
}

interface ComboState {
  series: ComboSeries[];
  image: string;
}

const SERIES_TYPES = ALL_CHART_TYPES.filter(entry => !entry.depth && entry.type !== CHART.stock && !COMBO_CHART_TYPES.includes(entry.type));

export function SeriesTypesDialog() {
  const {close} = useDialogContext();
  const engine = useEngine();
  const {trans} = useTrans();
  const [series, setSeries] = useState<ComboSeries[] | null>(null);
  const [image, setImage] = useState('');
  const [error, setError] = useState<MessageDescriptor | null>(null);

  useEffect(() => {
    void engine.client.host<ComboState | null>('chartsComboStart').then(state => {
      setSeries(state?.series ?? []);
      setImage(state?.image ?? '');
    });
    return () => void engine.client.host('chartsComboEnd', false);
  }, [engine]);

  const change = async (index: number, value: {type?: number; secondary?: boolean}) => {
    const result = await engine.client.host<EngineResult & {state: ComboState | null}>('chartsComboSeries', index, value);
    setError(result && !result.ok ? chartError(result.error) : null);
    if (result?.state) {
      setSeries(result.state.series);
      setImage(result.state.image);
    }
  };

  return (
    <Dialog size="w-[520px]">
      <DialogHeader>
        <Trans message="Series chart types" />
      </DialogHeader>
      <DialogBody>
        <div className="flex flex-col gap-8">
          {image && <img src={image} alt="" className="mx-auto aspect-[8/5] w-[280px] rounded-lg border border-divider bg-white object-contain" draggable={false} />}
          <p className="text-sm text-muted">
            <Trans message="Choose the chart type and axis for each data series" />
          </p>
          {!!series?.length && (
            <div className="grid grid-cols-[minmax(0,1fr)_200px_96px] items-center gap-12 pt-6 text-xs text-muted">
              <span>
                <Trans message="Series" />
              </span>
              <span>
                <Trans message="Chart type" />
              </span>
              <span className="text-center">
                <Trans message="Secondary axis" />
              </span>
            </div>
          )}
          {series?.map((row, index) => (
            <div key={index} className="grid grid-cols-[minmax(0,1fr)_200px_96px] items-center gap-12">
              <span className="truncate text-sm">{row.name}</span>
              <Select
                aria-label={trans(message('Chart type'))}
                selectedValue={row.type}
                onSelectionChange={(next: PrimitiveValue) => void change(index, {type: Number(next)})}
              >
                {SERIES_TYPES.map(entry => (
                  <Option key={entry.type} value={entry.type} startIcon={<ChartGlyph name={entry.glyph} size={18} />}>
                    {trans(entry.label)}
                  </Option>
                ))}
              </Select>
              <span className="flex justify-center">
                <Checkbox aria-label={trans(message('Secondary axis'))} checked={row.secondary} disabled={!row.canSecondary} onChange={event => void change(index, {secondary: event.target.checked})} />
              </span>
            </div>
          ))}
          {error && (
            <p role="alert" className="text-sm text-danger">
              {trans(error)}
            </p>
          )}
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button
          variant="flat"
          color="primary"
          disabled={!series?.length}
          onClick={() =>
            void engine.client.host('chartsComboEnd', true).then(() => close(true))
          }
        >
          <Trans message="Apply" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

interface Recommendation {
  type: number;
  image: string;
}

export function RecommendedChartsDialog() {
  const {close} = useDialogContext();
  const engine = useEngine();
  const {trans} = useTrans();
  const [list, setList] = useState<Recommendation[] | null>(null);
  const [replace, setReplace] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    void engine.client.host<{replace: boolean; items: Recommendation[]}>('chartsRecommended').then(result => {
      setList(result?.items ?? []);
      setReplace(!!result?.replace);
      setSelected(result?.items[0]?.type ?? null);
    });
  }, [engine]);

  const insert = async (type: number | null) => {
    if (type === null) return;
    const result = await engine.client.host<EngineResult>('chartsRecommendedInsert', type);
    close(result ?? undefined);
  };

  return (
    <Dialog size="w-[600px]">
      <DialogHeader>{replace ? <Trans message="Change chart type" /> : <Trans message="Recommended charts" />}</DialogHeader>
      <DialogBody>
        {list && !list.length ? (
          <div className="py-24 text-center text-sm text-muted">
            <Trans message="Select the cells with the data you want to chart" />
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-12" role="listbox" aria-label={trans(message('Recommended charts'))}>
            {(list ?? []).map(item => {
              const label = trans(chartTypeEntry(item.type)?.label ?? message('Chart'));
              return (
                <button
                  key={item.type}
                  type="button"
                  role="option"
                  aria-selected={item.type === selected}
                  data-chart-type={item.type}
                  className={clsx(
                    'docs-press flex flex-col gap-6 rounded-xl border p-8 text-left outline-none transition-colors focus-visible:bg-hover',
                    item.type === selected ? 'border-primary ring-1 ring-primary' : 'border-divider hover:bg-hover',
                  )}
                  onClick={() => setSelected(item.type)}
                  onDoubleClick={() => void insert(item.type)}
                >
                  {item.image ? <img src={item.image} alt="" className="aspect-[8/5] w-full rounded-lg bg-white object-contain" draggable={false} /> : <div className="aspect-[8/5] w-full rounded-lg bg-alt" />}
                  <span className="truncate text-sm">{label}</span>
                </button>
              );
            })}
          </div>
        )}
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" disabled={selected === null} onClick={() => void insert(selected)}>
          {replace ? <Trans message="Apply" /> : <Trans message="Insert" />}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
