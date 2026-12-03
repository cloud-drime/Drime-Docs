import {useState} from 'react';
import {Trans} from '../../../i18n';
import {Button, Dialog, DialogBody, DialogFooter, DialogHeader, useDialogContext} from '../../../ui';
import {NumberField} from '../../../shell/number-field';

export function RotationDialog({angle}: {angle: number}) {
  const {close} = useDialogContext();
  const [value, setValue] = useState(angle === 255 ? 0 : angle);
  return (
    <Dialog size="xs">
      <DialogHeader>
        <Trans message="Custom angle" />
      </DialogHeader>
      <DialogBody>
        <NumberField label={<Trans message="Angle" />} value={value} min={-90} max={90} suffix="°" onChange={setValue} />
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" onClick={() => close(value)}>
          <Trans message="Apply" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
