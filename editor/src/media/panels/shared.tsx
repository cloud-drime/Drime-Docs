import {ReactNode, useCallback, useEffect, useRef, useState} from 'react';
import {
  FlipHorizontalIcon,
  FlipVerticalIcon,
  LockIcon,
  RotateLeftIcon,
  RotateRightIcon,
  SettingsIcon,
  TextArtIcon,
  UnlockIcon,
  WrapBehindIcon,
  WrapInFrontIcon,
  WrapInlineIcon,
  WrapSquareIcon,
  WrapThroughIcon,
  WrapTightIcon,
  WrapTopBottomIcon,
} from '@drime-docs/icons';
import {message, MessageDescriptor, Trans} from '../../i18n';
import {Radio, RadioGroup} from '../../ui';
import {useCommandRunner} from '../../commands/command-context';
import {useEngine} from '../../engine/engine-context';
import {PanelActionRow, PanelEmpty, PanelFrame} from '../../shell/panels/panel-frame';
import {CELL_ANCHOR, WRAP} from '../constants';
import {cmToMm, degToRad, mmToCm, radToDeg} from '../wire';
import type {WireDrawing} from '../drawing';
import {useDrawingAdapter} from '../drawing-adapter';
import {FieldRow, IconAction, NumField, Section} from '../parts';

export const WRAP_CHOICES: {value: number; label: MessageDescriptor; icon: ReactNode}[] = [
  {value: WRAP.Inline, label: message('Inline'), icon: <WrapInlineIcon size="sm" />},
  {value: WRAP.Square, label: message('Square'), icon: <WrapSquareIcon size="sm" />},
  {value: WRAP.Tight, label: message('Tight'), icon: <WrapTightIcon size="sm" />},
  {value: WRAP.Through, label: message('Through'), icon: <WrapThroughIcon size="sm" />},
  {value: WRAP.TopAndBottom, label: message('Top and bottom'), icon: <WrapTopBottomIcon size="sm" />},
  {value: WRAP.InFront, label: message('In front of text'), icon: <WrapInFrontIcon size="sm" />},
  {value: WRAP.Behind, label: message('Behind text'), icon: <WrapBehindIcon size="sm" />},
];

export function WrapSection({drawing, locked}: {drawing: WireDrawing; locked: boolean}) {
  const engine = useEngine();
  const disabled = locked || !drawing.CanBeFlow || !!drawing.FromGroup;
  return (
    <Section title={<Trans message="Wrapping style" />}>
      <div className="flex flex-wrap gap-2">
        {WRAP_CHOICES.map(choice => (
          <IconAction
            key={choice.value}
            label={choice.label}
            active={drawing.WrappingStyle === choice.value}
            disabled={disabled}
            onClick={() => void engine.client.host('mediaSetWrap', choice.value)}
          >
            {choice.icon}
          </IconAction>
        ))}
      </div>
    </Section>
  );
}

const ANCHOR_CHOICES: {value: number; label: MessageDescriptor}[] = [
  {value: CELL_ANCHOR.TwoCell, label: message('Move and size with cells')},
  {value: CELL_ANCHOR.OneCell, label: message("Move but don't size with cells")},
  {value: CELL_ANCHOR.Absolute, label: message("Don't move or size with cells")},
];

function AnchorSection({drawing, locked}: {drawing: WireDrawing; locked: boolean}) {
  const engine = useEngine();
  const adapter = useDrawingAdapter();
  return (
    <Section title={<Trans message="Cell snapping" />}>
      <RadioGroup size="sm" orientation="vertical" disabled={locked}>
        {ANCHOR_CHOICES.map(choice => (
          <Radio
            key={choice.value}
            value={choice.value}
            checked={drawing.Anchor === choice.value}
            data-anchor={choice.value}
            onChange={() => void adapter.apply(engine, {Anchor: choice.value})}
          >
            <Trans {...choice.label} />
          </Radio>
        ))}
      </RadioGroup>
    </Section>
  );
}

export function SizeSection({drawing, locked, children}: {drawing: WireDrawing; locked: boolean; children?: ReactNode}) {
  const engine = useEngine();
  const adapter = useDrawingAdapter();
  const width = mmToCm(drawing.Width);
  const height = mmToCm(drawing.Height);
  const keep = !!drawing.LockAspect;
  const ratio = useRatioDraft(width, height);
  const resize = (next: {width?: number; height?: number}) => {
    let w = next.width ?? width;
    let h = next.height ?? height;
    if (keep && ratio > 0) {
      if (next.width !== undefined) h = w / ratio;
      else if (next.height !== undefined) w = h * ratio;
    }
    void adapter.apply(engine, {Width: cmToMm(w), Height: cmToMm(h)});
  };
  return (
    <Section title={<Trans message="Size" />}>
      {adapter.editableSize ? (
        <div className="flex items-end gap-6">
          <NumField label={<Trans message="Width" />} value={width} unit="cm" min={0.01} max={1000} step={0.1} decimals={2} disabled={locked} width="w-full" onChange={value => resize({width: value})} />
          <IconAction label={keep ? message('Unlock aspect ratio') : message('Lock aspect ratio')} active={keep} disabled={locked} onClick={() => void adapter.apply(engine, {LockAspect: !keep})}>
            {keep ? <LockIcon size="sm" /> : <UnlockIcon size="sm" />}
          </IconAction>
          <NumField label={<Trans message="Height" />} value={height} unit="cm" min={0.01} max={1000} step={0.1} decimals={2} disabled={locked} width="w-full" onChange={value => resize({height: value})} />
        </div>
      ) : (
        <>
          <FieldRow label={<Trans message="Width" />}>
            <span className="text-sm tabular-nums">{width.toFixed(2)} cm</span>
          </FieldRow>
          <FieldRow label={<Trans message="Height" />}>
            <span className="text-sm tabular-nums">{height.toFixed(2)} cm</span>
          </FieldRow>
        </>
      )}
      {children}
    </Section>
  );
}

export function RotationSection({drawing, locked}: {drawing: WireDrawing; locked: boolean}) {
  const engine = useEngine();
  const {apply} = useDrawingAdapter();
  const rotation = drawing.Rot === null || drawing.Rot === undefined ? 0 : Math.floor(radToDeg(drawing.Rot) + 0.5);
  return (
    <Section title={<Trans message="Rotation" />}>
      <FieldRow label={<Trans message="Angle" />}>
        <NumField value={rotation} unit="°" min={-3600} max={3600} step={1} decimals={0} disabled={locked} width="w-[88px]" onChange={degrees => void apply(engine, {Rot: degToRad(degrees)})} />
      </FieldRow>
      <div className="flex gap-2">
        <IconAction label={message('Rotate 90° counterclockwise')} disabled={locked} onClick={() => void apply(engine, {RotAdd: degToRad(270)})}>
          <RotateLeftIcon size="sm" />
        </IconAction>
        <IconAction label={message('Rotate 90° clockwise')} disabled={locked} onClick={() => void apply(engine, {RotAdd: degToRad(90)})}>
          <RotateRightIcon size="sm" />
        </IconAction>
        <IconAction label={message('Flip horizontally')} disabled={locked} onClick={() => void apply(engine, {FlipHInvert: true})}>
          <FlipHorizontalIcon size="sm" />
        </IconAction>
        <IconAction label={message('Flip vertically')} disabled={locked} onClick={() => void apply(engine, {FlipVInvert: true})}>
          <FlipVerticalIcon size="sm" />
        </IconAction>
      </div>
    </Section>
  );
}

export function PlacementSections({drawing, locked}: {drawing: WireDrawing; locked: boolean}) {
  const adapter = useDrawingAdapter();
  return (
    <>
      {adapter.wrap && <WrapSection drawing={drawing} locked={locked} />}
      {adapter.anchor && <AnchorSection drawing={drawing} locked={locked} />}
    </>
  );
}

export function AdvancedLink({disabled}: {disabled?: boolean}) {
  const run = useCommandRunner();
  return (
    <Section>
      <PanelActionRow icon={<SettingsIcon size="sm" />} disabled={disabled} onClick={() => run('media.advanced')}>
        <Trans message="Advanced settings" />
      </PanelActionRow>
    </Section>
  );
}

export function PanelSwitchLink({panel, label, disabled}: {panel: 'shape' | 'textart'; label: MessageDescriptor; disabled?: boolean}) {
  const run = useCommandRunner();
  return (
    <Section>
      <PanelActionRow icon={<TextArtIcon size="sm" />} disabled={disabled} onClick={() => run('media.panel', panel)}>
        <Trans {...label} />
      </PanelActionRow>
    </Section>
  );
}

export function MediaPanelFrame({title, empty, children}: {title: MessageDescriptor; empty?: ReactNode; children?: ReactNode}) {
  return (
    <PanelFrame title={<Trans {...title} />} sections={!empty}>
      {empty ? <PanelEmpty>{empty}</PanelEmpty> : children}
    </PanelFrame>
  );
}

export function useSliderTransaction(apply: (value: number) => void) {
  const engine = useEngine();
  const pending = useRef<number | undefined>(undefined);
  const timer = useRef<number | undefined>(undefined);
  const dragging = useRef(false);
  const applyRef = useRef(apply);
  applyRef.current = apply;

  const flush = useCallback(() => {
    if (pending.current !== undefined) {
      applyRef.current(pending.current);
      pending.current = undefined;
    }
  }, []);

  const onLive = useCallback(
    (value: number) => {
      pending.current = value;
      if (!dragging.current) {
        dragging.current = true;
        void engine.client.call('setStartPointHistory');
        timer.current = window.setInterval(flush, 100);
      }
    },
    [engine, flush],
  );

  const onDone = useCallback(
    (value: number) => {
      window.clearInterval(timer.current);
      pending.current = value;
      if (dragging.current) {
        dragging.current = false;
        void engine.client.call('setEndPointHistory');
      }
      flush();
    },
    [engine, flush],
  );

  useEffect(() => () => window.clearInterval(timer.current), []);
  return {onLive, onDone};
}

export function useRatioDraft(width: number, height: number) {
  const [ratio, setRatio] = useState(height > 0 ? width / height : 1);
  useEffect(() => {
    if (height > 0) setRatio(width / height);
  }, [width, height]);
  return ratio;
}
