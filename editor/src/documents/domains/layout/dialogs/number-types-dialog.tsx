import {useEffect, useState} from 'react';
import {Dialog, DialogBody, DialogHeader, Option, type PrimitiveValue, Select, useDialogContext} from '../../../../ui';
import {Trans, useLocale} from '../../../../i18n';
import type {EngineHandle} from '../../../../engine/engine-context';
import {NUM_FORMAT} from '../number-formats';
import {DialogActions} from '../ui';

export function NumberTypesDialog({engine, current}: {engine: EngineHandle; current?: number}) {
  const {close} = useDialogContext();
  const localeCode = useLocale();
  const [formats, setFormats] = useState<{value: number; label: string}[]>([]);
  const [selected, setSelected] = useState<number>(current ?? NUM_FORMAT.decimal);

  useEffect(() => {
    let cancelled = false;
    engine.client.host<{value: number; label: string}[]>('layoutNumberFormats', localeCode || 'en').then(list => {
      if (!cancelled) setFormats(list);
    });
    return () => {
      cancelled = true;
    };
  }, [engine, localeCode]);

  return (
    <Dialog size="xs">
      <DialogHeader>
        <Trans message="Select numbering type" />
      </DialogHeader>
      <DialogBody>
        <Select selectedValue={selected} onSelectionChange={(value: PrimitiveValue) => setSelected(Number(value))}>
          {formats.map(entry => (
            <Option key={entry.value} value={entry.value}>
              {entry.label}
            </Option>
          ))}
        </Select>
      </DialogBody>
      <DialogActions onConfirm={() => close(selected)} />
    </Dialog>
  );
}
