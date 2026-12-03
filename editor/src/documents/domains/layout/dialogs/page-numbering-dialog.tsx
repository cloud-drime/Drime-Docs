import {useEffect, useState} from 'react';
import {Dialog, DialogBody, DialogHeader, openDialog, Option, type PrimitiveValue, Select, useDialogContext} from '../../../../ui';
import {message, Trans, useLocale, useTrans} from '../../../../i18n';
import {useEngine} from '../../../../engine/engine-context';
import {Choice, DialogActions, NumberField} from '../ui';
import {isKnownFormat, useNumberFormats, rememberNumberFormat, MORE_TYPES} from '../number-formats';
import {MAX_START_PAGE} from '../constants';
import {NumberTypesDialog} from './number-types-dialog';

export interface PageNumberingResult {
  start: number;
  format?: number;
}

export function PageNumberingDialog({start, format}: {start: number | undefined; format: number | undefined}) {
  const {close} = useDialogContext();
  const engine = useEngine();
  const localeCode = useLocale();
  const {trans} = useTrans();
  const known = isKnownFormat(format);
  const [mode, setMode] = useState<'previous' | 'from'>(start !== undefined && start >= 0 ? 'from' : 'previous');
  const [from, setFrom] = useState(start !== undefined && start >= 0 ? start : 1);
  const [selected, setSelected] = useState<number | undefined>(known ? format : undefined);
  const formats = useNumberFormats(known ? format : undefined);
  const [custom, setCustom] = useState<{value: number; label: string} | null>(null);

  useEffect(() => {
    if (selected === undefined) return;
    if (formats.some(entry => entry.value === selected) || custom?.value === selected) return;
    let cancelled = false;
    engine.client.host<string>('layoutNumberFormatLabel', selected, localeCode || 'en').then(label => {
      if (!cancelled) setCustom({value: selected, label});
    });
    return () => {
      cancelled = true;
    };
  }, [engine, selected, formats, custom, localeCode]);

  const choose = async (value: number) => {
    if (value !== MORE_TYPES) {
      setSelected(value);
      return;
    }
    const picked = (await openDialog(NumberTypesDialog, {engine, current: selected})) as number | undefined;
    if (picked !== undefined) {
      rememberNumberFormat(picked);
      setSelected(picked);
    }
  };

  const confirm = () => {
    const result: PageNumberingResult = {start: mode === 'previous' ? -1 : from};
    if (selected !== undefined) {
      rememberNumberFormat(selected);
      result.format = selected;
    }
    close(result);
  };

  return (
    <Dialog size="sm">
      <DialogHeader>
        <Trans message="Numbering settings" />
      </DialogHeader>
      <DialogBody>
        <div className="flex flex-col gap-12">
          <Choice name="page-numbering" checked={mode === 'previous'} onSelect={() => setMode('previous')}>
            <Trans message="Continue from previous section" />
          </Choice>
          <div className="flex items-center gap-10">
            <Choice name="page-numbering" checked={mode === 'from'} onSelect={() => setMode('from')}>
              <Trans message="Start at" />
            </Choice>
            <NumberField className="w-112" value={from} min={0} max={MAX_START_PAGE} step={1} decimals={0} disabled={mode !== 'from'} onChange={setFrom} />
          </div>
          <Select
            label={<Trans message="Number format" />}
            selectedValue={selected ?? ''}
            placeholder={trans(message('Keep the current format'))}
            onSelectionChange={(value: PrimitiveValue) => void choose(Number(value))}
          >
            {[
              ...formats,
              ...(custom && !formats.some(entry => entry.value === custom.value) ? [custom] : []),
            ].map(entry => (
              <Option key={entry.value} value={entry.value}>
                {entry.label}
              </Option>
            ))}
            <Option value={MORE_TYPES}>
              <Trans message="More types" />
            </Option>
          </Select>
        </div>
      </DialogBody>
      <DialogActions onConfirm={confirm} />
    </Dialog>
  );
}
