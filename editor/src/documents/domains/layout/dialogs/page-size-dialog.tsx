import {useState} from 'react';
import {Dialog, DialogBody, DialogHeader, Option, type PrimitiveValue, Select, useDialogContext} from '../../../../ui';
import {message, Trans} from '../../../../i18n';
import {DialogActions, ErrorLine, LengthField} from '../ui';
import {fromMM, toMM, useDocumentUnit} from '../units';
import {PAGE_SIZES} from '../constants';
import {MIN_TEXT_HEIGHT_MM, MIN_TEXT_WIDTH_MM, pageSizeError, SectionProps} from '../page-setup';

const CUSTOM = 'custom';

export function PageSizeDialog({section}: {section: SectionProps}) {
  const {close} = useDialogContext();
  const unit = useDocumentUnit();
  const portrait = section.W < section.H;

  const findPreset = (w: number, h: number) => {
    const width = portrait ? w : h;
    const height = portrait ? h : w;
    return PAGE_SIZES.find(p => Math.abs(p.size[0] - width) < 0.1 && Math.abs(p.size[1] - height) < 0.1)?.id ?? CUSTOM;
  };

  const [preset, setPreset] = useState(findPreset(section.W, section.H));
  const [width, setWidth] = useState(fromMM(section.W, unit));
  const [height, setHeight] = useState(fromMM(section.H, unit));
  const [error, setError] = useState<ReturnType<typeof message> | null>(null);

  const minW = fromMM(section.LeftMargin + section.RightMargin + MIN_TEXT_WIDTH_MM, unit);
  const minH = fromMM(section.TopMargin + section.BottomMargin + MIN_TEXT_HEIGHT_MM, unit);
  const max = fromMM(1189, unit);

  const choosePreset = (value: string) => {
    if (value === CUSTOM) {
      setPreset(CUSTOM);
      return;
    }
    const found = PAGE_SIZES.find(p => p.id === value);
    if (!found) return;
    const w = fromMM(portrait ? found.size[0] : found.size[1], unit);
    const h = fromMM(portrait ? found.size[1] : found.size[0], unit);
    setPreset(w < minW || h < minH ? CUSTOM : value);
    setWidth(w);
    setHeight(h);
    setError(null);
  };

  const confirm = () => {
    const w = toMM(width, unit);
    const h = toMM(height, unit);
    const problem = pageSizeError(section, w, h);
    if (problem) {
      setError(problem);
      return;
    }
    close({width: w, height: h});
  };

  return (
    <Dialog size="sm">
      <DialogHeader>
        <Trans message="Page size" />
      </DialogHeader>
      <DialogBody>
        <div className="flex flex-col gap-12">
          <Select
            label={<Trans message="Preset" />}
            selectedValue={preset}
            onSelectionChange={(value: PrimitiveValue) => choosePreset(String(value))}
          >
            {PAGE_SIZES.map(option => (
              <Option key={option.id} value={option.id}>
                <Trans {...option.label} />
              </Option>
            ))}
            <Option value={CUSTOM}>
              <Trans message="Custom" />
            </Option>
          </Select>
          <div className="grid grid-cols-2 gap-8">
            <LengthField
              label={<Trans message="Width" />}
              value={width}
              min={minW}
              max={max}
              onChange={value => {
                setWidth(value);
                setPreset(CUSTOM);
                setError(null);
              }}
            />
            <LengthField
              label={<Trans message="Height" />}
              value={height}
              min={minH}
              max={max}
              onChange={value => {
                setHeight(value);
                setPreset(CUSTOM);
                setError(null);
              }}
            />
          </div>
          {error && (
            <ErrorLine>
              <Trans {...error} />
            </ErrorLine>
          )}
        </div>
      </DialogBody>
      <DialogActions onConfirm={confirm} />
    </Dialog>
  );
}
