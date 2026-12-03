import {useState} from 'react';
import {Checkbox, Dialog, DialogBody, DialogHeader, useDialogContext} from '../../../../ui';
import {message, Trans, useTrans} from '../../../../i18n';
import {DialogActions, LengthField, NumberField} from '../ui';
import {fromMM, toMM, TWIPS_PER_MM, useDocumentUnit} from '../units';

export interface HyphenationSettings {
  auto: boolean;
  caps: boolean;
  zone: number;
  limit: number;
}

export function HyphenationDialog({settings}: {settings: HyphenationSettings}) {
  const {close} = useDialogContext();
  const unit = useDocumentUnit();
  const {trans} = useTrans();
  const [auto, setAuto] = useState(settings.auto);
  const [caps, setCaps] = useState(settings.caps);
  const [zone, setZone] = useState(fromMM(settings.zone / TWIPS_PER_MM, unit));
  const [limit, setLimit] = useState(settings.limit === 0 ? -1 : settings.limit);

  const confirm = () => {
    close({auto, caps, zone: Math.floor(toMM(zone, unit) * TWIPS_PER_MM), limit: limit < 0 ? 0 : limit});
  };

  return (
    <Dialog size="sm">
      <DialogHeader>
        <Trans message="Hyphenation" />
      </DialogHeader>
      <DialogBody>
        <div className="flex flex-col gap-14">
          <Checkbox checked={auto} onChange={event => setAuto(event.target.checked)}>
            <Trans message="Automatically hyphenate document" />
          </Checkbox>
          <Checkbox checked={caps} onChange={event => setCaps(event.target.checked)}>
            <Trans message="Hyphenate words in CAPS" />
          </Checkbox>
          <LengthField label={<Trans message="Hyphenation zone" />} value={zone} min={0} max={fromMM(558.7, unit)} onChange={setZone} />
          <NumberField
            label={<Trans message="Limit consecutive hyphens to" />}
            value={limit}
            min={1}
            max={32767}
            step={1}
            decimals={0}
            autoText={trans(message('No limit'))}
            onChange={setLimit}
          />
        </div>
      </DialogBody>
      <DialogActions onConfirm={confirm} />
    </Dialog>
  );
}
