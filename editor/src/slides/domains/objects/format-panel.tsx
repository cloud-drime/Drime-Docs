import {useEffect, useState} from 'react';
import clsx from 'clsx';
import {message, Trans, useTrans} from '../../../i18n';
import {Option, type PrimitiveValue, Radio, RadioGroup, Select, TextField} from '../../../ui';
import {useCommand, useCommandRunner} from '../../../commands/command-context';
import {useEngine} from '../../../engine/engine-context';
import {PanelEmpty, PanelFrame} from '../../../shell/panels/panel-frame';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {DrawingAdapterProvider} from '../../../media/drawing-adapter';
import {FillEditor, StrokeEditor} from '../../../media/fill-stroke';
import {FieldRow, GalleryTile, NumField, PercentSlider, Section, TextAction} from '../../../media/parts';
import {PanelSwitchLink, RotationSection, SizeSection, useSliderTransaction} from '../../../media/panels/shared';
import {ShadowDialog} from '../../../media/shadow-dialog';
import {isTextArtShape, LINE_BEGIN, LINE_SIZE} from '../../../media/constants';
import {cmToMm, mmToCm, obj} from '../../../media/wire';
import {ArrowheadGlyph} from './icons';
import {ARROWHEADS} from './object-tools';
import {applyToObject, SLIDE_DRAWINGS, type SlideObject, strokeOf, useSlideObject} from './selection';

const SHADOWS = [
  {value: 'tl', x: -6, y: -6, label: message('Offset: top left')},
  {value: 't', x: 0, y: -6, label: message('Offset: top')},
  {value: 'tr', x: 6, y: -6, label: message('Offset: top right')},
  {value: 'l', x: -6, y: 0, label: message('Offset: left')},
  {value: 'ctr', x: 0, y: 0, label: message('Offset: center')},
  {value: 'r', x: 6, y: 0, label: message('Offset: right')},
  {value: 'bl', x: -6, y: 6, label: message('Offset: bottom left')},
  {value: 'b', x: 0, y: 6, label: message('Offset: bottom')},
  {value: 'br', x: 6, y: 6, label: message('Offset: bottom right')},
];

const FIT = {none: 0, resize: 1, shrink: 2};
const V_ALIGN = [
  {value: 4, label: message('Top')},
  {value: 1, label: message('Middle')},
  {value: 0, label: message('Bottom')},
];
const DIRECTIONS = [
  {value: 1, label: message('Horizontal')},
  {value: 3, label: message('Rotate text down')},
  {value: 4, label: message('Rotate text up')},
];
const PADDINGS = [
  ['Left', message('Left')],
  ['Right', message('Right')],
  ['Top', message('Top')],
  ['Bottom', message('Bottom')],
] as const;
const ARROW_SIZES = [
  {value: LINE_SIZE.small_small, label: message('Small')},
  {value: LINE_SIZE.mid_mid, label: message('Medium')},
  {value: LINE_SIZE.large_large, label: message('Large')},
];

export function FormatOptionsPanel() {
  return (
    <DrawingAdapterProvider adapter={SLIDE_DRAWINGS}>
      <FormatOptions />
    </DrawingAdapterProvider>
  );
}

function FormatOptions() {
  const object = useSlideObject(value => value);
  const title = <Trans message="Format options" />;
  if (!object) {
    return (
      <PanelFrame title={title}>
        <PanelEmpty>
          <Trans message="Select a shape, line or picture to format it" />
        </PanelEmpty>
      </PanelFrame>
    );
  }
  const locked = object.locked;
  const shape = object.kind === 'shape';
  const textArt = shape && isTextArtShape(object.value);
  return (
    <PanelFrame title={title} sections>
      {textArt && <PanelSwitchLink panel="textart" label={message('Text art settings')} disabled={locked} />}
      <SizeSection drawing={object.drawing} locked={locked} />
      <PositionSection object={object} />
      {object.kind !== 'chart' && object.kind !== 'table' && <RotationSection drawing={object.drawing} locked={locked} />}
      {shape && !textArt && !object.line && object.value.CanFill !== false && <ShapeFill object={object} />}
      {shape && !textArt && <ShapeLine object={object} />}
      {shape && object.line && <Arrowheads object={object} />}
      {object.kind === 'image' && <PictureSection object={object} />}
      {(shape || object.kind === 'image') && <ShadowSection object={object} />}
      {shape && !object.line && <TextFitting object={object} />}
      <AltText object={object} />
    </PanelFrame>
  );
}

function PositionSection({object}: {object: SlideObject}) {
  const engine = useEngine();
  const position = object.value.Position ?? {};
  const x = mmToCm(position.X ?? 0);
  const y = mmToCm(position.Y ?? 0);
  const move = (next: {x?: number; y?: number}) =>
    void applyToObject(engine, {Position: obj('CPosition', {X: cmToMm(next.x ?? x), Y: cmToMm(next.y ?? y)})});
  return (
    <Section title={<Trans message="Position" />}>
      <div className="flex items-end gap-6">
        <NumField label={<Trans message="Horizontal" />} value={x} unit="cm" min={-1000} max={1000} step={0.1} decimals={2} disabled={object.locked} width="w-full" onChange={value => move({x: value})} />
        <NumField label={<Trans message="Vertical" />} value={y} unit="cm" min={-1000} max={1000} step={0.1} decimals={2} disabled={object.locked} width="w-full" onChange={value => move({y: value})} />
      </div>
      <div className="flex gap-6">
        <CommandText id="object.center-horizontal" label={message('Center horizontally')} />
        <CommandText id="object.center-vertical" label={message('Center vertically')} />
      </div>
    </Section>
  );
}

function CommandText({id, label}: {id: string; label?: ReturnType<typeof message>}) {
  const {enabled, run, label: own, checked} = useCommand(id);
  return (
    <TextAction disabled={!enabled} active={checked === true} onClick={() => run()}>
      <Trans {...(label ?? own)} />
    </TextAction>
  );
}

function ShapeFill({object}: {object: SlideObject}) {
  const engine = useEngine();
  return <FillEditor fill={object.value.Fill} disabled={object.locked} onApply={Fill => void applyToObject(engine, {ShapeProperties: {Fill}})} />;
}

function ShapeLine({object}: {object: SlideObject}) {
  const engine = useEngine();
  return <StrokeEditor stroke={strokeOf(object)} disabled={object.locked} onApply={Stroke => void applyToObject(engine, {ShapeProperties: {Stroke}})} />;
}

function Arrowheads({object}: {object: SlideObject}) {
  const run = useCommandRunner();
  const {trans} = useTrans();
  const stroke = strokeOf(object);
  const sides = [
    {side: 'start' as const, label: message('Line start'), style: stroke?.Linebeginstyle ?? LINE_BEGIN.None, size: stroke?.Linebeginsize ?? LINE_SIZE.mid_mid, command: 'object.arrow-start'},
    {side: 'end' as const, label: message('Line end'), style: stroke?.Lineendstyle ?? LINE_BEGIN.None, size: stroke?.Lineendsize ?? LINE_SIZE.mid_mid, command: 'object.arrow-end'},
  ];
  return (
    <Section title={<Trans message="Line ends" />}>
      {sides.map(entry => (
        <div key={entry.side} className="flex flex-col gap-6">
          <span className="text-xs font-medium text-muted">
            <Trans {...entry.label} />
          </span>
          <div className="flex flex-wrap gap-2">
            {ARROWHEADS.map(head => (
              <GalleryTile key={head.value} label={trans(head.label)} size={40} active={entry.style === head.value} disabled={object.locked} dataValue={head.value} onClick={() => run(entry.command, head.value)}>
                <ArrowheadGlyph style={head.value} side={entry.side} width={32} />
              </GalleryTile>
            ))}
          </div>
          {entry.style !== LINE_BEGIN.None && (
            <FieldRow label={<Trans message="Size" />}>
              <Select
                className="w-[132px]"
                size="xs"
                disabled={object.locked}
                selectedValue={ARROW_SIZES.some(size => size.value === entry.size) ? entry.size : LINE_SIZE.mid_mid}
                onSelectionChange={(value: PrimitiveValue) => run('object.arrow-size', {side: entry.side, size: Number(value)})}
              >
                {ARROW_SIZES.map(size => (
                  <Option key={size.value} value={size.value}>
                    <Trans {...size.label} />
                  </Option>
                ))}
              </Select>
            </FieldRow>
          )}
        </div>
      ))}
    </Section>
  );
}

function PictureSection({object}: {object: SlideObject}) {
  const engine = useEngine();
  const transparency = useSliderTransaction(value => void applyToObject(engine, {Transparent: Math.round(value * 2.55)}));
  const raw = object.value.Transparent;
  const percent = raw === null || raw === undefined ? 100 : Math.round(raw / 2.55);
  return (
    <Section title={<Trans message="Picture" />}>
      <div className="flex flex-wrap gap-6">
        <CommandText id="media.crop" />
        <CommandText id="media.crop-fill" />
        <CommandText id="media.crop-fit" />
        <CommandText id="media.reset-crop" />
        <CommandText id="media.actual-size" />
      </div>
      <PercentSlider label={message('Opacity')} value={percent} disabled={object.locked} onLive={transparency.onLive} onDone={transparency.onDone} />
    </Section>
  );
}

function ShadowSection({object}: {object: SlideObject}) {
  const engine = useEngine();
  const {trans} = useTrans();
  const shadow = object.kind === 'shape' ? object.value.Shadow : object.value.ShapeProperties?.Shadow;
  const on = !!shadow;
  return (
    <Section title={<Trans message="Drop shadow" />}>
      <div className="grid w-[120px] grid-cols-3 gap-2">
        {SHADOWS.map(preset => (
          <GalleryTile key={preset.value} label={trans(preset.label)} size={36} disabled={object.locked} dataValue={preset.value} onClick={() => void engine.client.host('mediaSetShadow', {preset: preset.value})}>
            <span className="h-20 w-20 rounded-lg border border-divider bg-paper" style={{boxShadow: `${preset.x / 2}px ${preset.y / 2}px 2px rgb(0 0 0 / 0.3)`}} />
          </GalleryTile>
        ))}
      </div>
      <div className="flex gap-6">
        <TextAction disabled={object.locked || !on} onClick={() => void engine.client.host('mediaSetShadow', null)}>
          <Trans message="Remove shadow" />
        </TextAction>
        <TextAction disabled={object.locked} onClick={() => void openEngineDialog(engine, ShadowDialog, {})}>
          <Trans message="Adjust shadow" />
        </TextAction>
      </div>
    </Section>
  );
}

function TextFitting({object}: {object: SlideObject}) {
  const engine = useEngine();
  const run = useCommandRunner();
  const value = object.value;
  const fit = value.TextFitType ?? FIT.none;
  const paddings = value.Paddings ?? {};
  const pad = (side: 'Left' | 'Top' | 'Right' | 'Bottom') => mmToCm(paddings[side] ?? (side === 'Left' || side === 'Right' ? 2.54 : 1.27));
  const setPad = (side: 'Left' | 'Top' | 'Right' | 'Bottom', cm: number) =>
    void applyToObject(engine, {
      ShapeProperties: {
        Paddings: obj('asc_CPaddings', {Left: cmToMm(pad('Left')), Top: cmToMm(pad('Top')), Right: cmToMm(pad('Right')), Bottom: cmToMm(pad('Bottom')), [side]: cmToMm(cm)}),
      },
    });
  const shape = (fields: Record<string, unknown>) => void applyToObject(engine, {ShapeProperties: fields});
  return (
    <Section title={<Trans message="Text fitting" />}>
      <RadioGroup size="sm" orientation="vertical" disabled={object.locked}>
        <Radio value={FIT.none} checked={fit === FIT.none} onChange={() => shape({TextFitType: FIT.none})}>
          <Trans message="Do not autofit" />
        </Radio>
        <Radio value={FIT.shrink} checked={fit === FIT.shrink} onChange={() => shape({TextFitType: FIT.shrink})}>
          <Trans message="Shrink text on overflow" />
        </Radio>
        <Radio value={FIT.resize} checked={fit === FIT.resize} onChange={() => shape({TextFitType: FIT.resize})}>
          <Trans message="Resize shape to fit text" />
        </Radio>
      </RadioGroup>
      <FieldRow label={<Trans message="Vertical alignment" />}>
        <Select className="w-[132px]" size="xs" disabled={object.locked} selectedValue={value.VerticalTextAlign ?? 4} onSelectionChange={(next: PrimitiveValue) => run('object.text-align-vertical', Number(next))}>
          {V_ALIGN.map(item => (
            <Option key={item.value} value={item.value}>
              <Trans {...item.label} />
            </Option>
          ))}
        </Select>
      </FieldRow>
      <FieldRow label={<Trans message="Text direction" />}>
        <Select className="w-[132px]" size="xs" disabled={object.locked} selectedValue={value.Vert ?? 1} onSelectionChange={(next: PrimitiveValue) => run('object.text-direction', Number(next))}>
          {DIRECTIONS.map(item => (
            <Option key={item.value} value={item.value}>
              <Trans {...item.label} />
            </Option>
          ))}
        </Select>
      </FieldRow>
      <span className="text-xs font-medium text-muted">
        <Trans message="Padding" />
      </span>
      <div className="grid grid-cols-2 gap-6">
        {PADDINGS.map(([side, label]) => (
          <NumField
            key={side}
            label={<Trans {...label} />}
            value={pad(side)}
            unit="cm"
            min={0}
            max={50}
            step={0.1}
            decimals={2}
            disabled={object.locked}
            width="w-full"
            onChange={cm => setPad(side, cm)}
          />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-6">
        <NumField
          label={<Trans message="Columns" />}
          value={value.ColumnNumber ?? 1}
          min={1}
          max={16}
          step={1}
          decimals={0}
          disabled={object.locked}
          width="w-full"
          onChange={columns => shape({ColumnNumber: Math.round(columns)})}
        />
        <NumField
          label={<Trans message="Spacing" />}
          value={mmToCm(value.ColumnSpace ?? 0)}
          unit="cm"
          min={0}
          max={50}
          step={0.1}
          decimals={2}
          disabled={object.locked || (value.ColumnNumber ?? 1) < 2}
          width="w-full"
          onChange={cm => shape({ColumnSpace: cmToMm(cm)})}
        />
      </div>
    </Section>
  );
}

function AltText({object}: {object: SlideObject}) {
  const engine = useEngine();
  const [draft, setDraft] = useState({title: object.value.Title ?? '', description: object.value.Description ?? ''});
  useEffect(() => setDraft({title: object.value.Title ?? '', description: object.value.Description ?? ''}), [object.value.Title, object.value.Description]);
  const save = () => {
    if (draft.title === (object.value.Title ?? '') && draft.description === (object.value.Description ?? '')) return;
    void applyToObject(engine, {Title: draft.title, Description: draft.description});
  };
  return (
    <Section title={<Trans message="Alt text" />} className={clsx(object.locked && 'opacity-60')}>
      <TextField label={<Trans message="Title" />} value={draft.title} disabled={object.locked} onChange={event => setDraft({...draft, title: event.target.value})} onBlur={save} />
      <TextField
        inputElementType="textarea"
        rows={3}
        label={<Trans message="Description" />}
        value={draft.description}
        disabled={object.locked}
        onChange={event => setDraft({...draft, description: event.target.value})}
        onBlur={save}
      />
    </Section>
  );
}
