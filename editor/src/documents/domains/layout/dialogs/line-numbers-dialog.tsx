import {useState} from 'react';
import {Checkbox, Dialog, DialogBody, DialogHeader, Option, type PrimitiveValue, Select, useDialogContext} from '../../../../ui';
import {message, Trans, useTrans} from '../../../../i18n';
import {Choice, DialogActions, LengthField, NumberField, SectionTitle} from '../ui';
import {fromMM, toMM, TWIPS_PER_MM, useDocumentUnit} from '../units';
import {APPLY_TYPE, LINE_RESTART} from '../constants';

export interface LineNumbersProps {
  Restart: number;
  Start: number | null;
  Distance: number | null;
  CountBy: number | null;
}

let lastApplyTo: number = APPLY_TYPE.all;

export function LineNumbersDialog({current}: {current: LineNumbersProps | null}) {
  const {close} = useDialogContext();
  const unit = useDocumentUnit();
  const {trans} = useTrans();
  const [enabled, setEnabled] = useState(!!current);
  const [startAt, setStartAt] = useState(current?.Start ?? 1);
  const [fromText, setFromText] = useState(current?.Distance != null ? fromMM(current.Distance / TWIPS_PER_MM, unit) : -1);
  const [countBy, setCountBy] = useState(current?.CountBy ?? 1);
  const [restart, setRestart] = useState<number>(current?.Restart ?? LINE_RESTART.newPage);
  const [applyTo, setApplyTo] = useState(lastApplyTo);

  const confirm = () => {
    lastApplyTo = applyTo;
    close({
      type: applyTo,
      props: enabled
        ? {
            __c: 'Asc.CSectionLnNumType',
            __new: true,
            Restart: restart,
            Start: startAt,
            Distance: fromText < 0 ? null : Math.floor(toMM(fromText, unit) * TWIPS_PER_MM),
            CountBy: countBy,
          }
        : null,
    });
  };

  return (
    <Dialog size="md">
      <DialogHeader>
        <Trans message="Line numbers" />
      </DialogHeader>
      <DialogBody>
        <div className="flex flex-col gap-14">
          <Checkbox checked={enabled} onChange={event => setEnabled(event.target.checked)}>
            <Trans message="Add line numbering" />
          </Checkbox>
          <div className="grid grid-cols-3 gap-8">
            <NumberField label={<Trans message="Start at" />} value={startAt} min={1} max={32767} step={1} decimals={0} disabled={!enabled} onChange={setStartAt} />
            <LengthField
              label={<Trans message="From text" />}
              value={fromText}
              min={fromMM(1, unit)}
              max={fromMM(558.7, unit)}
              autoText={trans(message('Auto'))}
              disabled={!enabled}
              onChange={setFromText}
            />
            <NumberField label={<Trans message="Count by" />} value={countBy} min={1} max={100} step={1} decimals={0} disabled={!enabled} onChange={setCountBy} />
          </div>
          <div className="flex flex-col gap-8">
            <SectionTitle>
              <Trans message="Numbering" />
            </SectionTitle>
            <Choice name="line-numbers-restart" disabled={!enabled} checked={restart === LINE_RESTART.newPage} onSelect={() => setRestart(LINE_RESTART.newPage)}>
              <Trans message="Restart each page" />
            </Choice>
            <Choice name="line-numbers-restart" disabled={!enabled} checked={restart === LINE_RESTART.newSection} onSelect={() => setRestart(LINE_RESTART.newSection)}>
              <Trans message="Restart each section" />
            </Choice>
            <Choice name="line-numbers-restart" disabled={!enabled} checked={restart === LINE_RESTART.continuous} onSelect={() => setRestart(LINE_RESTART.continuous)}>
              <Trans message="Continuous" />
            </Choice>
          </div>
          <Select label={<Trans message="Apply changes to" />} selectedValue={applyTo} onSelectionChange={(value: PrimitiveValue) => setApplyTo(Number(value))}>
            <Option value={APPLY_TYPE.current}>
              <Trans message="Current section" />
            </Option>
            <Option value={APPLY_TYPE.toEnd}>
              <Trans message="This point forward" />
            </Option>
            <Option value={APPLY_TYPE.all}>
              <Trans message="Whole document" />
            </Option>
          </Select>
        </div>
      </DialogBody>
      <DialogActions onConfirm={confirm} />
    </Dialog>
  );
}
