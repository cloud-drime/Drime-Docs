import {ReactNode, useState} from 'react';
import {message, type MessageDescriptor, Trans, useTrans} from '../../../../i18n';
import {Button, Checkbox, Dialog, DialogBody, DialogFooter, DialogHeader, TextField, useDialogContext} from '../../../../ui';
import {useEngine} from '../../../../engine/engine-context';
import {NumberField} from '../../../../shell/number-field';

export interface PivotGroupState {
  date: boolean;
  autoStart: boolean;
  autoEnd: boolean;
  start: string;
  end: string;
  by: string;
  days: number;
  units: string[];
  defaults: {start: string; end: string} | null;
}

type GroupError = 'start' | 'end' | 'by' | 'order' | 'units' | 'closed';

const UNITS: [string, MessageDescriptor][] = [
  ['Seconds', message('Seconds')],
  ['Minutes', message('Minutes')],
  ['Hours', message('Hours')],
  ['Days', message('Days')],
  ['Months', message('Months')],
  ['Quarters', message('Quarters')],
  ['Years', message('Years')],
];

function Row({control, children}: {control: ReactNode; children: ReactNode}) {
  return (
    <div className="flex items-start justify-between gap-12">
      <div className="flex min-h-42 min-w-0 flex-auto items-center">{control}</div>
      <div className="w-[160px] flex-shrink-0">{children}</div>
    </div>
  );
}

export function PivotGroupDialog({initial}: {initial: PivotGroupState}) {
  const {close} = useDialogContext();
  const engine = useEngine();
  const {trans} = useTrans();
  const [values, setValues] = useState(initial);
  const [error, setError] = useState<GroupError | null>(null);
  const set = (patch: Partial<PivotGroupState>) => {
    setError(null);
    setValues(current => ({...current, ...patch}));
  };
  const daysEnabled = values.units.length === 1 && values.units[0] === 'Days';
  const invalid = values.date ? message('Enter a valid date.') : message('Enter a number.');
  const fieldError = (key: GroupError) => (error === key ? <Trans {...invalid} /> : error === 'order' && key === 'end' ? <Trans message="The end must be greater than the start." /> : undefined);

  const submit = async () => {
    if (values.date && !values.units.length) return;
    const result = await engine.client.host<{error: GroupError | null}>('cellPivotGroupApply', values);
    if (result?.error && result.error !== 'closed') {
      setError(result.error);
      return;
    }
    close(true);
  };

  const toggleUnit = (unit: string, on: boolean) => set({units: on ? UNITS.map(([key]) => key).filter(key => key === unit || values.units.includes(key)) : values.units.filter(key => key !== unit)});

  return (
    <Dialog size="w-[440px]">
      <DialogHeader>
        <Trans message="Grouping" />
      </DialogHeader>
      <DialogBody className="flex flex-col gap-10">
        <span className="text-sm font-semibold text-main">
          <Trans message="Auto" />
        </span>
        <Row
          control={
            <Checkbox checked={values.autoStart} onChange={event => set({autoStart: event.target.checked, ...(event.target.checked && values.defaults ? {start: values.defaults.start} : {})})}>
              <Trans message="Starting at" />
            </Checkbox>
          }
        >
          <TextField
            autoFocus
            aria-label={trans(message('Starting at'))}
            value={values.start}
            invalid={!!fieldError('start')}
            errorMessage={fieldError('start')}
            onChange={event => set({start: event.target.value, autoStart: false})}
            onKeyDown={event => event.key === 'Enter' && void submit()}
          />
        </Row>
        <Row
          control={
            <Checkbox checked={values.autoEnd} onChange={event => set({autoEnd: event.target.checked, ...(event.target.checked && values.defaults ? {end: values.defaults.end} : {})})}>
              <Trans message="Ending at" />
            </Checkbox>
          }
        >
          <TextField
            aria-label={trans(message('Ending at'))}
            value={values.end}
            invalid={!!fieldError('end')}
            errorMessage={fieldError('end')}
            onChange={event => set({end: event.target.value, autoEnd: false})}
            onKeyDown={event => event.key === 'Enter' && void submit()}
          />
        </Row>
        {values.date ? (
          <>
            <span className="mt-4 text-sm font-semibold text-main">
              <Trans message="By" />
            </span>
            <div className="docs-scrollbar flex max-h-[220px] flex-col overflow-y-auto rounded-xl border border-divider p-4">
              {UNITS.map(([key, label]) => (
                <label key={key} className="flex h-32 items-center gap-8 rounded-lg px-6 text-sm hover:bg-hover">
                  <Checkbox size="sm" checked={values.units.includes(key)} onChange={event => toggleUnit(key, event.target.checked)} />
                  <span className="truncate">
                    <Trans {...label} />
                  </span>
                </label>
              ))}
            </div>
            <Row
              control={
                <span className={daysEnabled ? 'text-sm text-main' : 'text-sm text-muted'}>
                  <Trans message="Number of days" />
                </span>
              }
            >
              <NumberField ariaLabel={trans(message('Number of days'))} value={values.days} min={1} max={32767} disabled={!daysEnabled} onChange={days => set({days})} />
            </Row>
          </>
        ) : (
          <Row
            control={
              <span className="pl-28 text-sm text-main">
                <Trans message="By" />
              </span>
            }
          >
            <TextField
              aria-label={trans(message('By'))}
              value={values.by}
              invalid={!!fieldError('by')}
              errorMessage={fieldError('by')}
              onChange={event => set({by: event.target.value})}
              onKeyDown={event => event.key === 'Enter' && void submit()}
            />
          </Row>
        )}
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" disabled={values.date && !values.units.length} onClick={() => void submit()}>
          <Trans message="Group" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
