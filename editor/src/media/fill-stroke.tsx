import {ReactNode, useEffect, useState} from 'react';
import clsx from 'clsx';
import {DeleteIcon, LinkChainIcon, MonitorIcon, PlusIcon, StorageLogoIcon} from '@drime-docs/icons';
import {message, MessageDescriptor, Trans, useTrans} from '../i18n';
import {Option, PillTabs, type PrimitiveValue, Select, Tooltip} from '../ui';
import {useEngine} from '../engine/engine-context';
import {openEngineDialog} from '../shell/engine-dialog';
import {ColorPicker} from '../shell/color/color-picker';
import {PanelActionRow} from '../shell/panels/panel-frame';
import {BLIP, FILL, GRAD, STROKE} from './constants';
import {colorFromHex, hexFromWire, mmToPt, noFill, obj, ptToMm, solidFill} from './wire';
import type {WireFill, WireFillValue, WireStroke} from './drawing';
import {pickImageFiles, sendFilesToEngine, type UploadTarget} from './upload';
import {pickStorageImages} from './storage-images';
import {ImageUrlDialog} from './image-url-dialog';
import {ColorField, FieldRow, PercentSlider, Section, SliderField, TextAction} from './parts';
import {useStorageName} from '../shell/file/brand';
import {DEFAULT_FILL} from '../shell/color/palettes';

const percentOf = (raw: number | null | undefined) => (raw === null || raw === undefined ? 100 : Math.round(raw / 2.55));

type Fill = Record<string, unknown>;

interface Gradient {
  type: number;
  angle: number;
  colors: string[];
  positions: number[];
}

const GRADIENT_DEFAULT: Gradient = {type: GRAD.Linear, angle: 90, colors: [DEFAULT_FILL, '#ffffff'], positions: [0, 100]};

function readGradient(fill: WireFillValue | null | undefined): Gradient {
  const positions: number[] = (fill?.Positions ?? []).map((position: number | null) => (position ?? 0) / 1000);
  const colors: string[] = (fill?.Colors ?? []).map(color => hexFromWire(color) ?? '#000000');
  return {
    type: fill?.GradType ?? GRAD.Linear,
    angle: Math.floor((fill?.LinearAngle ?? 0) / 60000),
    colors: colors.length >= 2 ? colors : GRADIENT_DEFAULT.colors,
    positions: positions.length >= 2 ? positions : GRADIENT_DEFAULT.positions,
  };
}

function gradientFill(g: Gradient): Fill {
  return obj('asc_CShapeFill', {
    Type: FILL.Grad,
    Fill: obj('asc_CFillGrad', {
      GradType: g.type,
      ...(g.type === GRAD.Linear ? {LinearAngle: g.angle * 60000, LinearScale: true} : {}),
      Positions: g.positions.map(position => position * 1000),
      Colors: g.colors.map(colorFromHex),
    }),
  });
}

function InlineColors({value, disabled, onChange}: {value: string | null; disabled?: boolean; onChange: (hex: string) => void}) {
  return (
    <div className={clsx('-mx-[10px]', disabled && 'pointer-events-none opacity-40')} aria-disabled={disabled || undefined}>
      <ColorPicker value={value} onChange={onChange} />
    </div>
  );
}

function PickTile({label, active, disabled, onPick, children}: {label: string; active?: boolean; disabled?: boolean; onPick: () => void; children: ReactNode}) {
  return (
    <Tooltip label={label} delay={600}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={!!active}
        disabled={disabled}
        onMouseDown={event => event.preventDefault()}
        onClick={onPick}
        className="group/tile relative aspect-square w-full overflow-hidden rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-primary/50 disabled:pointer-events-none disabled:opacity-40"
      >
        {children}
        <span
          aria-hidden
          className={clsx(
            'pointer-events-none absolute inset-0 rounded-lg border-2 transition-colors duration-150',
            active ? 'border-text-main' : 'border-transparent group-hover/tile:border-[#c3c8cf] dark:group-hover/tile:border-white/40',
          )}
        />
      </button>
    </Tooltip>
  );
}

function GradientEditor({fill, disabled, onChange}: {fill: WireFillValue | null | undefined; disabled?: boolean; onChange: (fill: Fill) => void}) {
  const {trans} = useTrans();
  const gradient = readGradient(fill);
  const [current, setCurrent] = useState(0);
  const index = Math.min(current, gradient.colors.length - 1);
  const push = (next: Gradient) => onChange(gradientFill(next));
  const addStop = () => {
    if (gradient.colors.length >= 10) return;
    const colors = [...gradient.colors];
    const positions = [...gradient.positions];
    const at = index + 1 < colors.length ? index + 1 : index;
    colors.splice(at, 0, gradient.colors[index]);
    positions.splice(at, 0, Math.min(100, Math.round(((positions[at - 1] ?? 0) + (positions[at] ?? 100)) / 2)));
    push({...gradient, colors, positions});
    setCurrent(at);
  };
  const removeStop = () => {
    if (gradient.colors.length <= 2) return;
    const colors = gradient.colors.filter((_, i) => i !== index);
    const positions = gradient.positions.filter((_, i) => i !== index);
    push({...gradient, colors, positions});
    setCurrent(Math.max(0, index - 1));
  };
  return (
    <div className="flex flex-col gap-12">
      <PillTabs<'linear' | 'radial'>
        size="sm"
        fullWidth
        aria-label={trans(message('Style'))}
        value={gradient.type === GRAD.Path ? 'radial' : 'linear'}
        onChange={value => push({...gradient, type: value === 'radial' ? GRAD.Path : GRAD.Linear})}
        items={[
          {key: 'linear', label: <Trans message="Linear" />, disabled},
          {key: 'radial', label: <Trans message="Radial" />, disabled},
        ]}
      />
      {gradient.type === GRAD.Linear && (
        <SliderField label={message('Angle')} value={gradient.angle} max={359} unit="°" disabled={disabled} onDone={angle => push({...gradient, angle})} />
      )}
      <div
        className="h-14 rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.08)]"
        style={{background: `linear-gradient(to right, ${gradient.colors.map((color, i) => `${color} ${gradient.positions[i]}%`).join(', ')})`}}
      />
      <div className="flex flex-wrap items-center gap-4" role="group" aria-label={trans(message('Gradient points'))}>
        {gradient.colors.map((color, i) => (
          <button
            key={i}
            type="button"
            aria-pressed={i === index}
            aria-label={`${gradient.positions[i]}%`}
            disabled={disabled}
            className={clsx('flex h-34 w-34 items-center justify-center rounded-lg outline-none focus-visible:bg-hover', i === index ? 'bg-selected' : 'hover:bg-hover')}
            onClick={() => setCurrent(i)}
          >
            <span className="h-20 w-20 rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.12)]" style={{background: color}} />
          </button>
        ))}
      </div>
      <InlineColors value={gradient.colors[index]} disabled={disabled} onChange={hex => push({...gradient, colors: gradient.colors.map((color, i) => (i === index ? hex : color))})} />
      <SliderField
        label={message('Position')}
        value={gradient.positions[index]}
        unit="%"
        disabled={disabled}
        onDone={position => push({...gradient, positions: gradient.positions.map((value, i) => (i === index ? position : value))})}
      />
      <div className="flex gap-8">
        <TextAction disabled={disabled || gradient.colors.length >= 10} onClick={addStop}>
          <PlusIcon size="sm" />
          <Trans message="Add point" />
        </TextAction>
        <TextAction disabled={disabled || gradient.colors.length <= 2} onClick={removeStop}>
          <DeleteIcon size="sm" />
          <Trans message="Remove point" />
        </TextAction>
      </div>
    </div>
  );
}

const HATCH_TYPES = [0, 1, 3, 2, 4, 53, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 22, 23, 24, 25, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 49, 50];

function PatternEditor({fill, disabled, onChange}: {fill: WireFillValue | null | undefined; disabled?: boolean; onChange: (fill: Fill) => void}) {
  const engine = useEngine();
  const {trans} = useTrans();
  const fg = hexFromWire(fill?.ColorFg) ?? DEFAULT_FILL;
  const bg = hexFromWire(fill?.ColorBg) ?? '#ffffff';
  const type = fill?.PatternType ?? HATCH_TYPES[0];
  const [layer, setLayer] = useState<'fg' | 'bg'>('fg');
  const [previews, setPreviews] = useState<Record<number, string>>({});
  useEffect(() => {
    let cancelled = false;
    void engine.client
      .host<Record<number, string>>('mediaPatternPreviews', HATCH_TYPES, fg, bg)
      .then(images => !cancelled && setPreviews(images))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [engine, fg, bg]);
  const push = (next: {type: number; fg: string; bg: string}) =>
    onChange(obj('asc_CShapeFill', {Type: FILL.Pattern, Fill: obj('asc_CFillHatch', {PatternType: next.type, ColorFg: colorFromHex(next.fg), ColorBg: colorFromHex(next.bg)})}));
  return (
    <div className="flex flex-col gap-12">
      <div className="grid grid-cols-8 gap-4">
        {HATCH_TYPES.map((pattern, index) => (
          <PickTile key={pattern} label={trans(message('Pattern :n', {values: {n: index + 1}}))} active={pattern === type} disabled={disabled} onPick={() => push({type: pattern, fg, bg})}>
            <span
              className="absolute inset-[3px] rounded-[5px]"
              style={previews[pattern] ? {backgroundImage: `url(${previews[pattern]})`, backgroundSize: '8px 8px', imageRendering: 'pixelated'} : {background: bg}}
            />
          </PickTile>
        ))}
      </div>
      <PillTabs<'fg' | 'bg'>
        size="sm"
        fullWidth
        aria-label={trans(message('Color'))}
        value={layer}
        onChange={setLayer}
        items={[
          {key: 'fg', label: <Trans message="Foreground color" />},
          {key: 'bg', label: <Trans message="Background color" />},
        ]}
      />
      <InlineColors value={layer === 'fg' ? fg : bg} disabled={disabled} onChange={hex => push(layer === 'fg' ? {type, fg: hex, bg} : {type, fg, bg: hex})} />
    </div>
  );
}

export interface PictureTarget {
  upload: (blipType: number) => UploadTarget;
  fromUrl: (url: string, token: string | undefined, blipType: number) => void;
}

function BlipEditor({fill, disabled, onChange, pictures}: {fill: WireFillValue | null | undefined; disabled?: boolean; onChange: (fill: Fill) => void; pictures?: PictureTarget}) {
  const engine = useEngine();
  const {trans} = useTrans();
  const storage = useStorageName();
  const type = fill?.Type ?? BLIP.Stretch;
  const [textures, setTextures] = useState<{id: number; image: string}[]>([]);
  useEffect(() => {
    void engine.client
      .host<{id: number; image: string}[]>('mediaTextures')
      .then(setTextures)
      .catch(() => {});
  }, [engine]);
  const fromFile = async () => {
    const files = await pickImageFiles(false);
    engine.focus();
    await sendFilesToEngine(engine, files.slice(0, 1), pictures ? pictures.upload(type) : {kind: 'shape-fill', textureType: type});
  };
  const fromStorage = async () => {
    if (!engine.host.files.pick) return;
    const picked = await pickStorageImages(engine, {confirmLabel: message('Choose')});
    engine.focus();
    if (!picked?.urls.length) return;
    if (pictures) pictures.fromUrl(picked.urls[0], picked.token, type);
    else void engine.client.host('mediaFillImageUrl', picked.urls[0], picked.token, type);
  };
  const fromUrl = async () => {
    const url = await openEngineDialog<object, string>(engine, ImageUrlDialog, {});
    if (url) onChange(obj('asc_CShapeFill', {Type: FILL.Blip, Fill: obj('asc_CFillBlip', {Url: url, Type: type})}));
  };
  return (
    <div className="flex flex-col gap-12">
      <div className="flex flex-col">
        <PanelActionRow icon={<MonitorIcon size="sm" />} disabled={disabled} onClick={() => void fromFile()}>
          <Trans message="Upload from device" />
        </PanelActionRow>
        <PanelActionRow icon={<LinkChainIcon size="sm" />} disabled={disabled} onClick={() => void fromUrl()}>
          <Trans message="Upload from URL" />
        </PanelActionRow>
        {!!engine.host.files.pick && (
          <PanelActionRow icon={<StorageLogoIcon size="sm" />} disabled={disabled} onClick={() => void fromStorage()}>
            <Trans message="Upload from :storage" values={{storage}} />
          </PanelActionRow>
        )}
      </div>
      <PillTabs<'stretch' | 'tile'>
        size="sm"
        fullWidth
        aria-label={trans(message('Layout'))}
        value={type === BLIP.Tile ? 'tile' : 'stretch'}
        onChange={value => onChange(obj('asc_CShapeFill', {Type: FILL.Blip, Fill: obj('asc_CFillBlip', {Type: value === 'tile' ? BLIP.Tile : BLIP.Stretch})}))}
        items={[
          {key: 'stretch', label: <Trans message="Stretch" />, disabled},
          {key: 'tile', label: <Trans message="Tile" />, disabled},
        ]}
      />
      {!!textures.length && (
        <div className="flex flex-col gap-8">
          <span className="text-xs font-medium text-muted">
            <Trans message="Texture" />
          </span>
          <div className="grid grid-cols-6 gap-6">
            {textures.map(texture => (
              <PickTile
                key={texture.id}
                label={trans(message('Texture'))}
                disabled={disabled}
                active={fill?.TextureId === texture.id}
                onPick={() => onChange(obj('asc_CShapeFill', {Type: FILL.Blip, Fill: obj('asc_CFillBlip', {Type: BLIP.Tile, TextureId: texture.id})}))}
              >
                <img src={texture.image} alt="" className="absolute inset-[3px] h-[calc(100%-6px)] w-[calc(100%-6px)] rounded-[5px] object-cover" draggable={false} />
              </PickTile>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function FillEditor({
  fill,
  onApply,
  disabled,
  simple,
  pictures,
}: {
  fill: WireFill | null | undefined;
  onApply: (fill: Fill) => void;
  disabled?: boolean;
  simple?: boolean;
  pictures?: PictureTarget;
}) {
  const type = fill?.Type ?? null;
  const [view, setView] = useState<number | null>(null);
  const shown = view ?? (type === null || type === FILL.None ? FILL.NoFill : type);
  useEffect(() => setView(null), [type]);

  const choose = (value: number) => {
    setView(value);
    if (value === FILL.NoFill) onApply(noFill());
    else if (value === FILL.Solid && type !== FILL.Solid) onApply(solidFill(DEFAULT_FILL));
    else if (value === FILL.Grad && type !== FILL.Grad) onApply(gradientFill(GRADIENT_DEFAULT));
  };

  return (
    <Section title={<Trans message="Fill" />}>
      <Select className="w-full" disabled={disabled} selectedValue={shown} onSelectionChange={(value: PrimitiveValue) => choose(Number(value))}>
        <Option value={FILL.Solid}>
          <Trans message="Color fill" />
        </Option>
        <Option value={FILL.Grad}>
          <Trans message="Gradient fill" />
        </Option>
        {!simple && (
          <Option value={FILL.Blip}>
            <Trans message="Picture or texture" />
          </Option>
        )}
        {!simple && (
          <Option value={FILL.Pattern}>
            <Trans message="Pattern" />
          </Option>
        )}
        <Option value={FILL.NoFill}>
          <Trans message="No fill" />
        </Option>
      </Select>
      {shown === FILL.Solid && <InlineColors value={hexFromWire(fill?.Fill?.Color)} disabled={disabled} onChange={hex => onApply(solidFill(hex))} />}
      {shown === FILL.Grad && <GradientEditor fill={fill?.Fill} disabled={disabled} onChange={onApply} />}
      {shown === FILL.Blip && <BlipEditor fill={fill?.Fill} disabled={disabled} onChange={onApply} pictures={pictures} />}
      {shown === FILL.Pattern && <PatternEditor fill={fill?.Fill} disabled={disabled} onChange={onApply} />}
      {shown !== FILL.NoFill && (
        <PercentSlider
          label={message('Opacity')}
          value={percentOf(fill?.Transparent)}
          disabled={disabled}
          onDone={value => onApply(obj('asc_CShapeFill', {Transparent: Math.round(value * 2.55)}))}
        />
      )}
    </Section>
  );
}

const DASHES: {value: number; label: MessageDescriptor}[] = [
  {value: 6, label: message('Solid')},
  {value: 0, label: message('Dash')},
  {value: 1, label: message('Dash dot')},
  {value: 3, label: message('Long dash')},
  {value: 4, label: message('Long dash dot')},
  {value: 5, label: message('Long dash dot dot')},
  {value: 10, label: message('Round dot')},
  {value: 7, label: message('Square dot')},
];

const WIDTHS = [0, 0.5, 1, 1.5, 2.25, 3, 4.5, 6];

export function StrokeEditor({stroke, onApply, disabled}: {stroke: WireStroke | null | undefined; onApply: (stroke: Record<string, unknown>) => void; disabled?: boolean}) {
  const none = !stroke || stroke.Type === STROKE.None;
  const width = none ? 0 : mmToPt(stroke?.Width ?? 0);
  const color = hexFromWire(stroke?.Color) ?? '#000000';
  const dash = stroke?.PrstDash ?? 6;
  const line = (fields: Record<string, unknown>) => onApply(obj('asc_CStroke', fields));
  const setWidth = (pt: number) => {
    if (pt < 0.00001) line({Type: STROKE.None});
    else line({Type: STROKE.Color, Width: ptToMm(pt), Color: colorFromHex(color), PrstDash: dash, Transparent: stroke?.Transparent ?? 255});
  };
  return (
    <Section title={<Trans message="Line" />}>
      <FieldRow label={<Trans message="Size" />}>
        <Select className="w-[132px]" size="xs" disabled={disabled} selectedValue={WIDTHS.find(value => Math.abs(value - width) < 0.01) ?? width} onSelectionChange={(value: PrimitiveValue) => setWidth(Number(value))}>
          {[...new Set([...WIDTHS, ...(WIDTHS.some(value => Math.abs(value - width) < 0.01) ? [] : [width])])]
            .sort((a, b) => a - b)
            .map(value => (
              <Option key={value} value={value}>
                {value === 0 ? <Trans message="No line" /> : `${parseFloat(value.toFixed(2))} pt`}
              </Option>
            ))}
        </Select>
      </FieldRow>
      <FieldRow label={<Trans message="Color" />}>
        <ColorField label={message('Line color')} value={none ? null : color} disabled={disabled} onChange={hex => line({Type: STROKE.Color, Color: colorFromHex(hex), Width: ptToMm(width || 1), PrstDash: dash})} />
      </FieldRow>
      <FieldRow label={<Trans message="Type" />}>
        <Select className="w-[132px]" size="xs" disabled={disabled || none} selectedValue={dash} onSelectionChange={(value: PrimitiveValue) => line({Type: STROKE.Color, Width: ptToMm(width), Color: colorFromHex(color), PrstDash: Number(value)})}>
          {DASHES.map(item => (
            <Option key={item.value} value={item.value}>
              <Trans {...item.label} />
            </Option>
          ))}
        </Select>
      </FieldRow>
      {!none && (
        <PercentSlider
          label={message('Opacity')}
          value={percentOf(stroke?.Transparent)}
          disabled={disabled}
          onDone={value => line({Type: STROKE.Color, Width: ptToMm(width), Color: colorFromHex(color), PrstDash: dash, Transparent: value * 2.55})}
        />
      )}
    </Section>
  );
}
