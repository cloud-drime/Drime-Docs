import {ReactNode, useState} from 'react';
import {message, type MessageDescriptor, Trans, useTrans} from '../../../../i18n';
import {Button, Checkbox, ConfirmationDialog, Dialog, DialogBody, DialogFooter, DialogHeader, Option, PillTabs, type PrimitiveValue, Select, TextField, useDialogContext} from '../../../../ui';
import {useEngine} from '../../../../engine/engine-context';
import {openEngineDialog, TabPanes} from '../../../../shell/engine-dialog';
import {type ValidationValues, V_TYPE} from '../validation';

const V_OP = {between: 0, notBetween: 1, equal: 2, notEqual: 3, less: 4, lessOrEqual: 5, greater: 6, greaterOrEqual: 7};

const TYPES: [number, MessageDescriptor][] = [
  [V_TYPE.none, message('Any value')],
  [V_TYPE.list, message('Dropdown list')],
  [V_TYPE.whole, message('Whole number')],
  [V_TYPE.decimal, message('Decimal')],
  [V_TYPE.date, message('Date')],
  [V_TYPE.time, message('Time')],
  [V_TYPE.textLength, message('Text length')],
  [V_TYPE.custom, message('Custom formula')],
];

const OPERATORS: [number, MessageDescriptor][] = [
  [V_OP.between, message('Between')],
  [V_OP.notBetween, message('Not between')],
  [V_OP.equal, message('Equal to')],
  [V_OP.notEqual, message('Not equal to')],
  [V_OP.greater, message('Greater than')],
  [V_OP.less, message('Less than')],
  [V_OP.greaterOrEqual, message('Greater than or equal to')],
  [V_OP.lessOrEqual, message('Less than or equal to')],
];

type Tab = 'settings' | 'input' | 'error';

function fieldLabels(type: number, operator: number): [MessageDescriptor, MessageDescriptor] {
  if (type === V_TYPE.list) return [message('Source: items separated by commas, or a range'), message('Maximum')];
  if (type === V_TYPE.custom) return [message('Formula'), message('Maximum')];
  const date = type === V_TYPE.date;
  const time = type === V_TYPE.time;
  if (operator === V_OP.between || operator === V_OP.notBetween) {
    return date ? [message('Start date'), message('End date')] : time ? [message('Start time'), message('End time')] : [message('Minimum'), message('Maximum')];
  }
  if (operator === V_OP.equal || operator === V_OP.notEqual) {
    return [date ? message('Date') : time ? message('Time') : type === V_TYPE.textLength ? message('Length') : message('Value'), message('Maximum')];
  }
  if (operator === V_OP.greater || operator === V_OP.greaterOrEqual) {
    return [date ? message('Start date') : time ? message('Start time') : message('Minimum'), message('Maximum')];
  }
  return [date ? message('End date') : time ? message('End time') : message('Maximum'), message('Maximum')];
}

const ERRORS: Record<string, MessageDescriptor> = {
  DataValidateNotNumeric: message('":field" must be a number, a numeric expression or a reference to a cell holding a number.'),
  DataValidateNegativeTextLength: message('A text length cannot be negative.'),
  DataValidateMustEnterValue: message('Enter a value in ":field".'),
  DataValidateMinGreaterMax: message('The maximum must be greater than or equal to the minimum.'),
  DataValidateInvalid: message('The value in ":field" is not valid.'),
  NamedRangeNotFound: message('A named range in ":field" cannot be found.'),
  DataValidateInvalidList: message('The source must be a list separated by commas, or a reference to a single row or column.'),
};

export function ValidationDialog({initial}: {initial: ValidationValues}) {
  const {close} = useDialogContext();
  const engine = useEngine();
  const {trans} = useTrans();
  const [tab, setTab] = useState<Tab>('settings');
  const [values, setValues] = useState(initial);
  const [error, setError] = useState<{text: MessageDescriptor; field: 1 | 2} | null>(null);
  const [applyToAll, setApplyToAll] = useState(false);

  const set = <K extends keyof ValidationValues>(key: K, value: ValidationValues[K]) => {
    setError(null);
    setValues(current => ({...current, [key]: value}));
  };

  const range = values.type !== V_TYPE.none && values.type !== V_TYPE.list && values.type !== V_TYPE.custom;
  const twoFields = range && (values.operator === V_OP.between || values.operator === V_OP.notBetween);
  const [label1, label2] = fieldLabels(values.type, values.operator);

  const submit = async () => {
    let result = await engine.client.host<string>('cellValidationCheck', values, twoFields);
    if (result.startsWith('FormulaEvaluateError')) {
      const go = await openEngineDialog(engine, ConfirmationDialog, {
        title: <Trans message="Continue?" />,
        body: <Trans message="The value currently evaluates to an error. Do you want to continue?" />,
        confirm: <Trans message="Continue" />,
      });
      if (!go) return;
      result = 'No';
    }
    if (result !== 'No') {
      const [name, which] = result.split(':');
      setTab('settings');
      setError({text: ERRORS[name] ?? message('The value in ":field" is not valid.'), field: which === '2' ? 2 : 1});
      return;
    }
    await engine.client.host('cellValidationApply', values, applyToAll);
    close(true);
  };

  const cancel = () => {
    void engine.client.host('cellValidationCancel');
    close();
  };

  const row = (children: ReactNode) => <div className="flex flex-col gap-12">{children}</div>;

  const settings = row(
    <>
      <div className="grid grid-cols-2 gap-12">
        <Select label={<Trans message="Allow" />} selectedValue={values.type} onSelectionChange={(next: PrimitiveValue) => set('type', Number(next))}>
          {TYPES.map(([value, label]) => (
            <Option key={value} value={value}>
              <Trans {...label} />
            </Option>
          ))}
        </Select>
        <Select label={<Trans message="Data" />} disabled={!range} selectedValue={values.operator} onSelectionChange={(next: PrimitiveValue) => set('operator', Number(next))}>
          {OPERATORS.map(([value, label]) => (
            <Option key={value} value={value}>
              <Trans {...label} />
            </Option>
          ))}
        </Select>
      </div>
      {values.type !== V_TYPE.none && (
        <div className={twoFields ? 'grid grid-cols-2 gap-12' : 'flex flex-col'}>
          <TextField
            label={<Trans {...label1} />}
            value={values.formula1}
            placeholder={values.type === V_TYPE.list ? 'Yes,No,Maybe' : values.type === V_TYPE.custom ? '=A1>0' : undefined}
            invalid={error?.field === 1}
            onChange={event => set('formula1', event.target.value)}
          />
          {twoFields && <TextField label={<Trans {...label2} />} value={values.formula2} invalid={error?.field === 2} onChange={event => set('formula2', event.target.value)} />}
        </div>
      )}
      {error && (
        <p className="text-sm text-danger">
          <Trans {...error.text} values={{field: trans(error.field === 2 ? label2 : label1)}} />
        </p>
      )}
      <div className="flex flex-col gap-8">
        <Checkbox checked={values.allowBlank} disabled={values.type === V_TYPE.none} onChange={event => set('allowBlank', event.target.checked)}>
          <Trans message="Ignore blank cells" />
        </Checkbox>
        {values.type === V_TYPE.list && (
          <Checkbox checked={values.showDropDown} onChange={event => set('showDropDown', event.target.checked)}>
            <Trans message="Show a dropdown in the cell" />
          </Checkbox>
        )}
        <Checkbox checked={applyToAll} disabled={initial.type === V_TYPE.none} onChange={event => setApplyToAll(event.target.checked)}>
          <Trans message="Apply to all other cells with the same rule" />
        </Checkbox>
      </div>
    </>,
  );

  const input = row(
    <>
      <Checkbox checked={values.showInput} onChange={event => set('showInput', event.target.checked)}>
        <Trans message="Show a help message when the cell is selected" />
      </Checkbox>
      <TextField label={<Trans message="Title" />} maxLength={32} disabled={!values.showInput} value={values.promptTitle} onChange={event => set('promptTitle', event.target.value)} />
      <TextField label={<Trans message="Message" />} inputElementType="textarea" rows={4} maxLength={255} disabled={!values.showInput} value={values.prompt} onChange={event => set('prompt', event.target.value)} />
    </>,
  );

  const alert = row(
    <>
      <Checkbox checked={values.showError} onChange={event => set('showError', event.target.checked)}>
        <Trans message="Show an alert when invalid data is entered" />
      </Checkbox>
      <Select label={<Trans message="Style" />} disabled={!values.showError} selectedValue={values.errorStyle} onSelectionChange={(next: PrimitiveValue) => set('errorStyle', Number(next))}>
        <Option value={0} description={<Trans message="Rejects the value" />}>
          <Trans message="Stop" />
        </Option>
        <Option value={1} description={<Trans message="Asks whether to keep the value" />}>
          <Trans message="Warning" />
        </Option>
        <Option value={2} description={<Trans message="Informs and keeps the value" />}>
          <Trans message="Information" />
        </Option>
      </Select>
      <TextField label={<Trans message="Title" />} maxLength={32} disabled={!values.showError} value={values.errorTitle} onChange={event => set('errorTitle', event.target.value)} />
      <TextField label={<Trans message="Message" />} inputElementType="textarea" rows={4} maxLength={255} disabled={!values.showError} value={values.error} onChange={event => set('error', event.target.value)} />
    </>,
  );

  return (
    <Dialog size="w-[560px]">
      <DialogHeader>
        <Trans message="Data validation" />
      </DialogHeader>
      <DialogBody>
        <PillTabs
          size="sm"
          value={tab}
          onChange={next => setTab(next as Tab)}
          items={[
            {key: 'settings', label: <Trans message="Criteria" />},
            {key: 'input', label: <Trans message="Help message" />},
            {key: 'error', label: <Trans message="Invalid data" />},
          ]}
        />
        <TabPanes
          className="mt-16 min-h-[340px]"
          active={tab}
          panes={[
            {key: 'settings', content: settings},
            {key: 'input', content: input},
            {key: 'error', content: alert},
          ]}
        />
      </DialogBody>
      <DialogFooter startAction={
        <Button variant="text" onClick={() => setValues({...values, type: V_TYPE.none, formula1: '', formula2: ''})}>
          <Trans message="Remove rule" />
        </Button>
      }>
        <Button variant="outline" onClick={cancel}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" onClick={() => void submit()}>
          <Trans message="Save" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
