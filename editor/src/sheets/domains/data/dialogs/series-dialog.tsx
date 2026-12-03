import {useState} from 'react';
import {Trans} from '../../../../i18n';
import {Button, Checkbox, Dialog, DialogBody, DialogFooter, DialogHeader, Radio, RadioGroup, TextField, useDialogContext} from '../../../../ui';
import {useEngine} from '../../../../engine/engine-context';

export interface SeriesValues {
  seriesIn: number;
  type: number;
  dateUnit: number;
  trend: boolean;
  step: number | string | null;
  stop: number | string | null;
}

const TYPE = {linear: 0, growth: 1, date: 2, autoFill: 3};

export function SeriesDialog({initial}: {initial: SeriesValues}) {
  const {close} = useDialogContext();
  const engine = useEngine();
  const [values, setValues] = useState({...initial, step: initial.step ?? '', stop: initial.stop ?? ''});
  const [error, setError] = useState<'step' | 'stop' | null>(null);
  const set = <K extends keyof SeriesValues>(key: K, value: SeriesValues[K]) => {
    setError(null);
    setValues(current => ({...current, [key]: value}));
  };
  const noValues = values.type === TYPE.autoFill || values.trend;

  const submit = async () => {
    const result = await engine.client.host<{error: 'step' | 'stop' | null}>('cellSeriesApply', {...values, step: noValues ? '' : values.step, stop: noValues ? '' : values.stop});
    if (result.error) {
      setError(result.error);
      return;
    }
    close(true);
  };

  const invalid = <Trans message="Enter a whole or decimal number." />;

  return (
    <Dialog size="w-[520px]">
      <DialogHeader>
        <Trans message="Fill series" />
      </DialogHeader>
      <DialogBody className="flex flex-col gap-18">
        <div className="grid grid-cols-3 gap-16">
          <RadioGroup label={<Trans message="Series in" />} orientation="vertical" className="flex flex-col gap-8">
            <Radio checked={values.seriesIn === 0} onChange={() => set('seriesIn', 0)}>
              <Trans message="Rows" />
            </Radio>
            <Radio checked={values.seriesIn === 1} onChange={() => set('seriesIn', 1)}>
              <Trans message="Columns" />
            </Radio>
          </RadioGroup>
          <RadioGroup label={<Trans message="Type" />} orientation="vertical" className="flex flex-col gap-8">
            <Radio checked={values.type === TYPE.linear} onChange={() => set('type', TYPE.linear)}>
              <Trans message="Linear" />
            </Radio>
            <Radio checked={values.type === TYPE.growth} onChange={() => set('type', TYPE.growth)}>
              <Trans message="Growth" />
            </Radio>
            <Radio checked={values.type === TYPE.date} disabled={values.trend} onChange={() => set('type', TYPE.date)}>
              <Trans message="Date" />
            </Radio>
            <Radio checked={values.type === TYPE.autoFill} disabled={values.trend} onChange={() => set('type', TYPE.autoFill)}>
              <Trans message="Autofill" />
            </Radio>
          </RadioGroup>
          <RadioGroup label={<Trans message="Date unit" />} orientation="vertical" className="flex flex-col gap-8" disabled={values.type !== TYPE.date}>
            <Radio checked={values.dateUnit === 0} onChange={() => set('dateUnit', 0)}>
              <Trans message="Day" />
            </Radio>
            <Radio checked={values.dateUnit === 1} onChange={() => set('dateUnit', 1)}>
              <Trans message="Weekday" />
            </Radio>
            <Radio checked={values.dateUnit === 2} onChange={() => set('dateUnit', 2)}>
              <Trans message="Month" />
            </Radio>
            <Radio checked={values.dateUnit === 3} onChange={() => set('dateUnit', 3)}>
              <Trans message="Year" />
            </Radio>
          </RadioGroup>
        </div>
        <Checkbox
          checked={values.trend}
          onChange={event => {
            const trend = event.target.checked;
            setValues(current => ({...current, trend, type: trend && (current.type === TYPE.date || current.type === TYPE.autoFill) ? TYPE.linear : current.type}));
          }}
        >
          <Trans message="Trend" />
        </Checkbox>
        <div className="grid grid-cols-2 gap-12">
          <TextField label={<Trans message="Step value" />} disabled={noValues} value={String(values.step ?? '')} invalid={error === 'step'} errorMessage={error === 'step' ? invalid : undefined} onChange={event => set('step', event.target.value)} />
          <TextField label={<Trans message="Stop value" />} disabled={noValues} value={String(values.stop ?? '')} invalid={error === 'stop'} errorMessage={error === 'stop' ? invalid : undefined} onChange={event => set('stop', event.target.value)} />
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" onClick={() => void submit()}>
          <Trans message="Fill" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
