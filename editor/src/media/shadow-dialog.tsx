import {useEffect, useRef, useState} from 'react';
import {Button, Dialog, DialogBody, DialogFooter, DialogHeader, useDialogContext} from '../ui';
import {message, Trans} from '../i18n';
import {useEngine} from '../engine/engine-context';
import {mmToPt, ptToMm} from './wire';
import {ColorField, FieldRow, NumField} from './parts';

interface ShadowValues {
  transparency: number;
  size: number;
  angle: number;
  distance: number;
  color: string;
}

export function ShadowDialog() {
  const {close} = useDialogContext();
  const engine = useEngine();
  const original = useRef<ShadowValues | null>(null);
  const [values, setValues] = useState<ShadowValues | null>(null);

  useEffect(() => {
    void engine.client.host<ShadowValues | null>('mediaShadowRead').then(read => {
      original.current = read;
      setValues(read ?? {transparency: 60, size: 100, angle: 0, distance: 0, color: '#000000'});
    });
  }, [engine]);

  if (!values) return <Dialog size="xs">{null}</Dialog>;

  const apply = (next: Partial<ShadowValues>) => {
    const merged = {...values, ...next};
    setValues(merged);
    void engine.client.host('mediaSetShadow', merged);
  };

  return (
    <Dialog size="xs">
      <DialogHeader>
        <Trans message="Adjust shadow" />
      </DialogHeader>
      <DialogBody>
        <div className="flex flex-col gap-10">
          <FieldRow label={<Trans message="Transparency" />}>
            <NumField value={values.transparency} unit="%" min={0} max={100} step={1} decimals={0} width="w-[96px]" onChange={transparency => apply({transparency})} />
          </FieldRow>
          <FieldRow label={<Trans message="Size" />}>
            <NumField value={values.size} unit="%" min={1} max={200} step={1} decimals={0} width="w-[96px]" onChange={size => apply({size})} />
          </FieldRow>
          <FieldRow label={<Trans message="Angle" />}>
            <NumField value={values.angle} unit="°" min={0} max={359} step={1} decimals={0} width="w-[96px]" onChange={angle => apply({angle})} />
          </FieldRow>
          <FieldRow label={<Trans message="Distance" />}>
            <NumField value={mmToPt(values.distance)} unit="pt" min={0} max={200} step={1} decimals={1} width="w-[96px]" onChange={pt => apply({distance: ptToMm(pt)})} />
          </FieldRow>
          <FieldRow label={<Trans message="Color" />}>
            <ColorField label={message('Shadow color')} value={values.color} onChange={color => apply({color})} />
          </FieldRow>
        </div>
      </DialogBody>
      <DialogFooter>
        <Button
          onClick={() => {
            void engine.client.host('mediaSetShadow', original.current);
            close();
          }}
        >
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" onClick={() => close()}>
          <Trans message="OK" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
