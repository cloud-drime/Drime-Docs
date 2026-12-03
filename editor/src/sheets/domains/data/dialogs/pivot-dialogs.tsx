import {useEffect, useState} from 'react';
import {message, type MessageDescriptor, Trans, useTrans} from '../../../../i18n';
import {Button, Checkbox, Dialog, DialogBody, DialogFooter, DialogHeader, Option, PillTabs, type PrimitiveValue, Radio, RadioGroup, Select, TextField, useDialogContext} from '../../../../ui';
import {useEngine} from '../../../../engine/engine-context';
import {TabPanes} from '../../../../shell/engine-dialog';
import {NumberField} from '../../../../shell/number-field';
import {SHOW_AS, SUMMARIZE} from '../pivot-options';

export interface PivotTarget {
  source: string;
  newSheet: boolean;
  target: string;
}

export function CreatePivotDialog({range, sheetName}: {range: string; sheetName: string}) {
  const {close} = useDialogContext();
  const engine = useEngine();
  const [source, setSource] = useState(range);
  const [newSheet, setNewSheet] = useState(true);
  const [target, setTarget] = useState('');
  const [errors, setErrors] = useState<{source?: MessageDescriptor; target?: MessageDescriptor}>({});

  const submit = async () => {
    const next: typeof errors = {};
    if (!source.trim()) next.source = message('This field is required.');
    else if ((await engine.client.host<string>('cellValidateRange', 'PivotTableData', source, false)) !== 'No') next.source = message('The range is not valid.');
    if (!newSheet) {
      if (!target.trim()) next.target = message('This field is required.');
      else if ((await engine.client.host<string>('cellValidateRange', 'PivotTableReport', target, false)) !== 'No') next.target = message('The range is not valid.');
    }
    setErrors(next);
    if (next.source || next.target) return;
    close({source: source.trim(), newSheet, target: newSheet ? sheetName : target.trim()} satisfies PivotTarget);
  };

  return (
    <Dialog size="w-[480px]">
      <DialogHeader>
        <Trans message="Create pivot table" />
      </DialogHeader>
      <DialogBody className="flex flex-col gap-14">
        <TextField
          autoFocus
          label={<Trans message="Data range" />}
          value={source}
          invalid={!!errors.source}
          errorMessage={errors.source ? <Trans {...errors.source} /> : undefined}
          onChange={event => setSource(event.target.value)}
        />
        <RadioGroup label={<Trans message="Insert in" />} orientation="vertical" className="flex flex-col gap-8">
          <Radio checked={newSheet} onChange={() => setNewSheet(true)}>
            <Trans message="New sheet" />
          </Radio>
          <Radio checked={!newSheet} onChange={() => setNewSheet(false)}>
            <Trans message="Existing sheet" />
          </Radio>
        </RadioGroup>
        {!newSheet && (
          <TextField
            label={<Trans message="Location" />}
            placeholder="Sheet1!$F$2"
            value={target}
            invalid={!!errors.target}
            errorMessage={errors.target ? <Trans {...errors.target} /> : undefined}
            onChange={event => setTarget(event.target.value)}
          />
        )}
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" onClick={() => void submit()}>
          <Trans message="Create" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

interface FieldSettings {
  sourceName: string;
  name: string;
  outline: boolean;
  compact: boolean;
  fillDownLabels: boolean;
  insertBlankRow: boolean;
  defaultSubtotal: boolean;
  subtotalTop: boolean;
  showAll: boolean;
  subtotals: string[];
}

const SUBTOTALS: [string, MessageDescriptor][] = [
  ['Sum', message('Sum')],
  ['CountA', message('Count')],
  ['Avg', message('Average')],
  ['Max', message('Max')],
  ['Min', message('Min')],
  ['Product', message('Product')],
  ['Count', message('Count numbers')],
  ['StdDev', message('Standard deviation')],
  ['StdDevP', message('Population standard deviation')],
  ['Var', message('Variance')],
  ['VarP', message('Population variance')],
];

export function PivotFieldDialog({index}: {index: number}) {
  const {close} = useDialogContext();
  const engine = useEngine();
  const [tab, setTab] = useState<'layout' | 'subtotals'>('layout');
  const [values, setValues] = useState<FieldSettings | null>(null);

  useEffect(() => {
    void engine.client.host<FieldSettings>('cellPivotField', index).then(setValues);
  }, [engine, index]);

  if (!values) return <Dialog size="w-[520px]" />;
  const set = <K extends keyof FieldSettings>(key: K, value: FieldSettings[K]) => setValues({...values, [key]: value});
  const form = !values.outline ? 'tabular' : values.compact ? 'compact' : 'outline';

  const layout = (
    <div className="flex flex-col gap-12">
      <RadioGroup label={<Trans message="Report form" />} orientation="vertical" className="flex flex-col gap-8">
        <Radio checked={form === 'tabular'} onChange={() => setValues({...values, outline: false, compact: false})}>
          <Trans message="Tabular" />
        </Radio>
        <Radio checked={form === 'outline'} onChange={() => setValues({...values, outline: true, compact: false})}>
          <Trans message="Outline" />
        </Radio>
        <Radio checked={form === 'compact'} onChange={() => setValues({...values, outline: true, compact: true})}>
          <Trans message="Compact" />
        </Radio>
      </RadioGroup>
      <Checkbox checked={values.fillDownLabels} onChange={event => set('fillDownLabels', event.target.checked)}>
        <Trans message="Repeat item labels on each row" />
      </Checkbox>
      <Checkbox checked={values.insertBlankRow} onChange={event => set('insertBlankRow', event.target.checked)}>
        <Trans message="Insert a blank row after each item" />
      </Checkbox>
      <Checkbox checked={values.showAll} onChange={event => set('showAll', event.target.checked)}>
        <Trans message="Show items with no data" />
      </Checkbox>
    </div>
  );

  const subtotals = (
    <div className="flex flex-col gap-12">
      <Checkbox checked={values.defaultSubtotal} onChange={event => set('defaultSubtotal', event.target.checked)}>
        <Trans message="Show subtotals" />
      </Checkbox>
      <RadioGroup orientation="horizontal" className="flex gap-16" disabled={!values.defaultSubtotal}>
        <Radio checked={values.subtotalTop} onChange={() => set('subtotalTop', true)}>
          <Trans message="At the top of the group" />
        </Radio>
        <Radio checked={!values.subtotalTop} onChange={() => set('subtotalTop', false)}>
          <Trans message="At the bottom of the group" />
        </Radio>
      </RadioGroup>
      <div className="grid grid-cols-2 gap-x-16 gap-y-8">
        {SUBTOTALS.map(([key, label]) => (
          <Checkbox
            key={key}
            disabled={!values.defaultSubtotal}
            checked={values.subtotals.includes(key)}
            onChange={event => set('subtotals', event.target.checked ? [...values.subtotals, key] : values.subtotals.filter(item => item !== key))}
          >
            <Trans {...label} />
          </Checkbox>
        ))}
      </div>
    </div>
  );

  return (
    <Dialog size="w-[520px]">
      <DialogHeader>
        <Trans message="Field settings" />
      </DialogHeader>
      <DialogBody className="flex flex-col gap-14">
        <span className="text-sm text-muted">
          <Trans message="Source: :name" values={{name: values.sourceName}} />
        </span>
        <TextField label={<Trans message="Custom name" />} value={values.name} onChange={event => set('name', event.target.value)} />
        <PillTabs
          size="sm"
          value={tab}
          onChange={next => setTab(next as 'layout' | 'subtotals')}
          items={[
            {key: 'layout', label: <Trans message="Layout" />},
            {key: 'subtotals', label: <Trans message="Subtotals" />},
          ]}
        />
        <TabPanes
          className="min-h-[220px]"
          active={tab}
          panes={[
            {key: 'layout', content: layout},
            {key: 'subtotals', content: subtotals},
          ]}
        />
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button
          variant="flat"
          color="primary"
          onClick={() => {
            void engine.client.host('cellPivotSetField', index, values);
            close(true);
          }}
        >
          <Trans message="Save" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

interface DataFieldSettings {
  sourceName: string;
  name: string;
  subtotal: number;
  showDataAs: number;
  baseField: number | null;
  baseItem: number | null;
  fields: string[];
  baseItems: {value: number; name: string}[];
}

const NO_BASE_FIELD = new Set([0, 7, 5, 6, 10, 11, 8]);
const WITH_BASE_ITEM = new Set([1, 2, 3]);

export function ValueFieldDialog({position}: {position: number}) {
  const {close} = useDialogContext();
  const engine = useEngine();
  const {trans} = useTrans();
  const [values, setValues] = useState<DataFieldSettings | null>(null);
  const [named, setNamed] = useState(false);

  useEffect(() => {
    void engine.client.host<DataFieldSettings>('cellPivotDataField', position).then(setValues);
  }, [engine, position]);

  if (!values) return <Dialog size="w-[480px]" />;
  const set = <K extends keyof DataFieldSettings>(key: K, value: DataFieldSettings[K]) => setValues({...values, [key]: value});
  const baseField = !NO_BASE_FIELD.has(values.showDataAs);
  const baseItem = WITH_BASE_ITEM.has(values.showDataAs);

  const pickBase = async (field: number) => {
    const items = await engine.client.host<{value: number; name: string}[]>('cellPivotBaseItems', field);
    setValues({...values, baseField: field, baseItems: items, baseItem: items[0]?.value ?? null});
  };

  return (
    <Dialog size="w-[480px]">
      <DialogHeader>
        <Trans message="Value field settings" />
      </DialogHeader>
      <DialogBody className="flex min-h-[340px] flex-col gap-12">
        <span className="text-sm text-muted">
          <Trans message="Source: :name" values={{name: values.sourceName}} />
        </span>
        <TextField
          label={<Trans message="Custom name" />}
          value={values.name}
          onChange={event => {
            setNamed(true);
            set('name', event.target.value);
          }}
        />
        <Select
          label={<Trans message="Summarize by" />}
          selectedValue={values.subtotal}
          onSelectionChange={(next: PrimitiveValue) => {
            const label = SUMMARIZE.find(([value]) => value === Number(next))?.[1];
            setValues({...values, subtotal: Number(next), name: named || !label ? values.name : trans(message(':function of :field', {values: {function: trans(label), field: values.sourceName}}))});
          }}
        >
          {SUMMARIZE.map(([value, label]) => (
            <Option key={value} value={value}>
              <Trans {...label} />
            </Option>
          ))}
        </Select>
        <Select label={<Trans message="Show values as" />} selectedValue={values.showDataAs} onSelectionChange={(next: PrimitiveValue) => set('showDataAs', Number(next))}>
          {SHOW_AS.map(([value, label]) => (
            <Option key={value} value={value}>
              <Trans {...label} />
            </Option>
          ))}
        </Select>
        <div className="grid grid-cols-2 gap-10">
          <Select label={<Trans message="Base field" />} disabled={!baseField} selectedValue={values.baseField} onSelectionChange={(next: PrimitiveValue) => void pickBase(Number(next))}>
            {values.fields.map((name, index) => (
              <Option key={index} value={index}>
                {name}
              </Option>
            ))}
          </Select>
          <Select label={<Trans message="Base item" />} disabled={!baseItem} selectedValue={values.baseItem} onSelectionChange={(next: PrimitiveValue) => set('baseItem', Number(next))}>
            {values.baseItems.map(item => (
              <Option key={item.value} value={item.value}>
                {item.name}
              </Option>
            ))}
          </Select>
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button
          variant="flat"
          color="primary"
          onClick={() => {
            void engine.client.host('cellPivotSetDataField', position, {
              name: values.name,
              subtotal: values.subtotal,
              showDataAs: values.showDataAs,
              baseField: baseField ? values.baseField : null,
              baseItem: baseItem ? values.baseItem : null,
            });
            close(true);
          }}
        >
          <Trans message="Save" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

export interface PivotAdvanced {
  name: string;
  rowGrandTotals: boolean;
  colGrandTotals: boolean;
  pageOverThenDown: boolean;
  pageWrap: number;
  showHeaders: boolean;
  autoFormatting: boolean;
  dataRef: string;
  title: string;
  description: string;
}

export function PivotAdvancedDialog({initial}: {initial: PivotAdvanced}) {
  const {close} = useDialogContext();
  const engine = useEngine();
  const [tab, setTab] = useState<'layout' | 'source' | 'alt'>('layout');
  const [values, setValues] = useState(initial);
  const [error, setError] = useState(false);
  const set = <K extends keyof PivotAdvanced>(key: K, value: PivotAdvanced[K]) => setValues(current => ({...current, [key]: value}));

  const submit = async () => {
    if (values.dataRef !== initial.dataRef && (await engine.client.host<string>('cellValidateRange', 'PivotTableData', values.dataRef, false)) !== 'No') {
      setTab('source');
      setError(true);
      return;
    }
    const changed: Partial<PivotAdvanced> = {...values};
    if (values.title === initial.title) delete changed.title;
    if (values.description === initial.description) delete changed.description;
    await engine.client.host('cellPivotSet', changed);
    close(true);
  };

  const layout = (
    <div className="flex flex-col gap-12">
      <TextField label={<Trans message="Name" />} value={values.name} onChange={event => set('name', event.target.value)} />
      <div className="flex flex-col gap-8">
        <span className="text-sm font-medium">
          <Trans message="Grand totals" />
        </span>
        <Checkbox checked={values.colGrandTotals} onChange={event => set('colGrandTotals', event.target.checked)}>
          <Trans message="Show for rows" />
        </Checkbox>
        <Checkbox checked={values.rowGrandTotals} onChange={event => set('rowGrandTotals', event.target.checked)}>
          <Trans message="Show for columns" />
        </Checkbox>
      </div>
      <div className="grid grid-cols-2 items-end gap-10">
        <Select label={<Trans message="Report filter fields" />} selectedValue={values.pageOverThenDown ? 'over' : 'down'} onSelectionChange={next => set('pageOverThenDown', next === 'over')}>
          <Option value="down">
            <Trans message="Down, then over" />
          </Option>
          <Option value="over">
            <Trans message="Over, then down" />
          </Option>
        </Select>
        <NumberField label={values.pageOverThenDown ? <Trans message="Fields per row" /> : <Trans message="Fields per column" />} value={values.pageWrap} min={0} max={255} onChange={value => set('pageWrap', value)} />
      </div>
      <Checkbox checked={values.showHeaders} onChange={event => set('showHeaders', event.target.checked)}>
        <Trans message="Show field headers for rows and columns" />
      </Checkbox>
      <Checkbox checked={values.autoFormatting} onChange={event => set('autoFormatting', event.target.checked)}>
        <Trans message="Autofit column widths on update" />
      </Checkbox>
    </div>
  );

  return (
    <Dialog size="w-[520px]">
      <DialogHeader>
        <Trans message="Pivot table settings" />
      </DialogHeader>
      <DialogBody>
        <PillTabs
          size="sm"
          value={tab}
          onChange={next => setTab(next as typeof tab)}
          items={[
            {key: 'layout', label: <Trans message="Name and layout" />},
            {key: 'source', label: <Trans message="Data source" />},
            {key: 'alt', label: <Trans message="Alternative text" />},
          ]}
        />
        <TabPanes
          className="mt-16 min-h-[320px]"
          active={tab}
          panes={[
            {key: 'layout', content: layout},
            {
              key: 'source',
              content: (
                <TextField
                  label={<Trans message="Data range" />}
                  value={values.dataRef}
                  invalid={error}
                  errorMessage={error ? <Trans message="The range is not valid." /> : undefined}
                  onChange={event => {
                    setError(false);
                    set('dataRef', event.target.value);
                  }}
                />
              ),
            },
            {
              key: 'alt',
              content: (
                <div className="flex flex-col gap-12">
                  <TextField label={<Trans message="Title" />} value={values.title} onChange={event => set('title', event.target.value)} />
                  <TextField label={<Trans message="Description" />} inputElementType="textarea" rows={4} value={values.description} onChange={event => set('description', event.target.value)} />
                </div>
              ),
            },
          ]}
        />
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" onClick={() => void submit()}>
          <Trans message="Save" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

export function SlicerDialog({fields}: {fields: string[]}) {
  const {close} = useDialogContext();
  const [checked, setChecked] = useState<string[]>([]);
  return (
    <Dialog size="w-[400px]">
      <DialogHeader>
        <Trans message="Add slicers" />
      </DialogHeader>
      <DialogBody className="flex flex-col gap-10">
        <p className="text-sm text-muted">
          <Trans message="A slicer filters the table with buttons. Choose the columns to slice by." />
        </p>
        <div className="docs-scrollbar flex max-h-[300px] flex-col overflow-y-auto rounded-xl border border-divider p-4">
          {fields.map(name => (
            <label key={name} className="flex h-32 items-center gap-8 rounded-lg px-6 text-sm hover:bg-hover">
              <Checkbox size="sm" checked={checked.includes(name)} onChange={event => setChecked(event.target.checked ? [...checked, name] : checked.filter(item => item !== name))} />
              <span className="truncate">{name}</span>
            </label>
          ))}
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" disabled={!checked.length} onClick={() => close(checked)}>
          <Trans message="Add" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
