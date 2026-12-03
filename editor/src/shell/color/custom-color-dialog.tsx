import {KeyboardEvent, PointerEvent, ReactNode, useRef, useState} from 'react';
import clsx from 'clsx';
import {EyedropperIcon} from '@drime-docs/icons';
import {message, type MessageDescriptor, Trans, useTrans} from '../../i18n';
import {
  Button,
  Dialog,
  DialogBody,
  DialogFooter,
  DialogHeader,
  FIELD_FILL,
  FIELD_FILL_HOVER,
  FIELD_FOCUS,
  FIELD_FOCUS_WITHIN,
  HexColorField,
  IconButton,
  openDialog,
  Tooltip,
  useDialogContext,
} from '../../ui';
import {clamp, clampChannel, hexToRgb, Hsv, hsvToRgb, hueColor, Rgb, rgbToHex, rgbToHsv} from './color-model';
import {HAIRLINE, toHex} from './palettes';

interface CustomColorDialogProps {
  title?: ReactNode;
  initial: string;
}

export function pickCustomColor(props: CustomColorDialogProps): Promise<string | undefined> {
  return openDialog<CustomColorDialogProps, string>(CustomColorDialog, props);
}

const HUE_STOPS = 'linear-gradient(to right,#ff0000 0%,#ffff00 17%,#00ff00 33%,#00ffff 50%,#0000ff 67%,#ff00ff 83%,#ff0000 100%)';
const SLIDER_FOCUS = 'outline-none focus-visible:ring-2 focus-visible:ring-text-main focus-visible:ring-offset-2 focus-visible:ring-offset-paper';
const LABEL = 'mb-6 block text-xs font-semibold uppercase text-muted';

type EyeDropperWindow = Window & {EyeDropper?: new () => {open: () => Promise<{sRGBHex?: string}>}};

function stepOf(event: KeyboardEvent, small: number, large: number) {
  return event.shiftKey ? large : small;
}

function CustomColorDialog({title, initial}: CustomColorDialogProps) {
  const {close, formId} = useDialogContext<string>();
  const {trans} = useTrans();
  const start = toHex(initial) ?? '#000000';
  const [hsv, setHsv] = useState<Hsv>(() => rgbToHsv(hexToRgb(start)));
  const rgb = hsvToRgb(hsv);
  const hex = rgbToHex(rgb);
  const eyeDropper = typeof window !== 'undefined' ? (window as EyeDropperWindow).EyeDropper : undefined;

  const setRgb = (next: Rgb) => setHsv(current => rgbToHsv(next, current.h));
  const setChannel = (channel: keyof Rgb, value: number) => setRgb({...rgb, [channel]: value});

  return (
    <Dialog size="w-[344px]">
      <DialogHeader>{title ?? <Trans message="Custom color" />}</DialogHeader>
      <DialogBody>
        <form
          id={formId}
          data-docs-custom-color=""
          onSubmit={event => {
            event.preventDefault();
            close(hex);
          }}
        >
          <SaturationArea hsv={hsv} hex={hex} onChange={setHsv} />
          <div className="mt-16 flex items-center gap-12">
            <span aria-hidden className="flex h-28 w-44 flex-shrink-0 overflow-hidden rounded-full" style={{boxShadow: HAIRLINE}}>
              <span className="flex-1" style={{background: start}} />
              <span className="flex-1" style={{background: hex}} />
            </span>
            <HueSlider hue={hsv.h} onChange={h => setHsv(current => ({...current, h}))} />
            {eyeDropper && (
              <Tooltip label={<Trans message="Pick a color from the screen" />}>
                <IconButton
                  size="sm"
                  radius="rounded-[10px]"
                  aria-label={trans(message('Pick a color from the screen'))}
                  onClick={async () => {
                    try {
                      const picked = toHex((await new eyeDropper().open()).sRGBHex);
                      if (picked) setRgb(hexToRgb(picked));
                    } catch {}
                  }}
                >
                  <EyedropperIcon />
                </IconButton>
              </Tooltip>
            )}
          </div>
          <div className="mt-16 flex gap-8">
            <label className="min-w-0 flex-[5]">
              <span className={LABEL}>
                <Trans message="Hex" />
              </span>
              <span className={clsx('flex h-36 items-center gap-2 rounded-[10px] px-10 text-sm', FIELD_FILL, FIELD_FILL_HOVER, FIELD_FOCUS_WITHIN)}>
                <span aria-hidden className="text-muted">
                  #
                </span>
                <HexColorField
                  color={hex}
                  onChange={next => setRgb(hexToRgb(next))}
                  onCommit={next => setRgb(hexToRgb(next))}
                  aria-label={trans(message('Hex color'))}
                  data-channel="hex"
                  className="w-full min-w-0 bg-transparent uppercase text-main outline-none"
                  autoComplete="off"
                  spellCheck="false"
                />
              </span>
            </label>
            <div className="min-w-0 flex-[7]" role="group" aria-label={trans(message('RGB'))}>
              <div className="grid grid-cols-3" aria-hidden>
                {['R', 'G', 'B'].map(name => (
                  <span key={name} className={LABEL}>
                    {name}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-px">
                <ChannelField label={message('Red')} channel="r" value={rgb.r} position="first" onChange={value => setChannel('r', value)} />
                <ChannelField label={message('Green')} channel="g" value={rgb.g} position="middle" onChange={value => setChannel('g', value)} />
                <ChannelField label={message('Blue')} channel="b" value={rgb.b} position="last" onChange={value => setChannel('b', value)} />
              </div>
            </div>
          </div>
        </form>
      </DialogBody>
      <DialogFooter>
        <Button variant="text" data-color-cancel="" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" type="submit" form={formId} data-color-apply="">
          <Trans message="Apply" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

function usePointerDrag(apply: (event: PointerEvent<HTMLDivElement>, box: DOMRect) => void) {
  return {
    onPointerDown: (event: PointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      event.currentTarget.focus();
      apply(event, event.currentTarget.getBoundingClientRect());
    },
    onPointerMove: (event: PointerEvent<HTMLDivElement>) => {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) apply(event, event.currentTarget.getBoundingClientRect());
    },
  };
}

function Handle({x, y, color}: {x: number; y: number; color: string}) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute h-18 w-18 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white transition-transform duration-100 group-focus-visible/slider:scale-125"
      style={{left: `${x * 100}%`, top: `${y * 100}%`, background: color, boxShadow: '0 0 0 1px rgb(0 0 0 / 0.14), 0 1px 4px rgb(0 0 0 / 0.3)'}}
    />
  );
}

function SaturationArea({hsv, hex, onChange}: {hsv: Hsv; hex: string; onChange: (hsv: Hsv) => void}) {
  const {trans} = useTrans();
  const drag = usePointerDrag((event, box) =>
    onChange({h: hsv.h, s: clamp((event.clientX - box.left) / box.width, 0, 1), v: clamp(1 - (event.clientY - box.top) / box.height, 0, 1)}),
  );
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = stepOf(event, 0.01, 0.1);
    const moves: Record<string, Partial<Hsv>> = {
      ArrowLeft: {s: hsv.s - step},
      ArrowRight: {s: hsv.s + step},
      ArrowDown: {v: hsv.v - step},
      ArrowUp: {v: hsv.v + step},
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    onChange({h: hsv.h, s: clamp(move.s ?? hsv.s, 0, 1), v: clamp(move.v ?? hsv.v, 0, 1)});
  };
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={trans(message('Saturation and brightness'))}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(hsv.s * 100)}
      aria-valuetext={hex.toUpperCase()}
      className={clsx('group/slider relative h-[176px] cursor-crosshair touch-none rounded-[12px]', SLIDER_FOCUS)}
      style={{background: `linear-gradient(to top,#000,rgb(0 0 0 / 0)),linear-gradient(to right,#fff,rgb(255 255 255 / 0)),${hueColor(hsv.h)}`, boxShadow: HAIRLINE}}
      onKeyDown={onKeyDown}
      {...drag}
    >
      <Handle x={hsv.s} y={1 - hsv.v} color={hex} />
    </div>
  );
}

function HueSlider({hue, onChange}: {hue: number; onChange: (hue: number) => void}) {
  const {trans} = useTrans();
  const drag = usePointerDrag((event, box) => onChange(clamp((event.clientX - box.left) / box.width, 0, 1) * 359.9));
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = stepOf(event, 1, 10);
    const next: Record<string, number> = {ArrowLeft: hue - step, ArrowDown: hue - step, ArrowRight: hue + step, ArrowUp: hue + step, Home: 0, End: 359.9};
    if (next[event.key] === undefined) return;
    event.preventDefault();
    onChange(clamp(next[event.key], 0, 359.9));
  };
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={trans(message('Hue'))}
      aria-valuemin={0}
      aria-valuemax={360}
      aria-valuenow={Math.round(hue)}
      data-color-hue=""
      className={clsx('group/slider relative h-14 min-w-0 flex-auto cursor-pointer touch-none rounded-full', SLIDER_FOCUS)}
      style={{background: HUE_STOPS, boxShadow: HAIRLINE}}
      onKeyDown={onKeyDown}
      {...drag}
    >
      <Handle x={hue / 360} y={0.5} color={hueColor(hue)} />
    </div>
  );
}

const CHANNEL_RADIUS = {first: 'rounded-l-[10px]', middle: '', last: 'rounded-r-[10px]'};

function ChannelField({
  label,
  channel,
  value,
  position,
  onChange,
}: {
  label: MessageDescriptor;
  channel: keyof Rgb;
  value: number;
  position: keyof typeof CHANNEL_RADIUS;
  onChange: (value: number) => void;
}) {
  const {trans} = useTrans();
  const [draft, setDraft] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);
  return (
    <input
      ref={field}
      aria-label={trans(label)}
      data-channel={channel}
      inputMode="numeric"
      autoComplete="off"
      value={draft ?? String(value)}
      className={clsx(
        'h-36 w-full min-w-0 px-10 text-sm tabular-nums text-main outline-none focus:relative focus:z-10',
        FIELD_FILL,
        FIELD_FILL_HOVER,
        FIELD_FOCUS,
        CHANNEL_RADIUS[position],
      )}
      onFocus={() => field.current?.select()}
      onBlur={() => setDraft(null)}
      onChange={event => {
        const text = event.target.value.replace(/\D/g, '').slice(0, 3);
        setDraft(text);
        if (text !== '') onChange(clampChannel(Number(text)));
      }}
      onKeyDown={event => {
        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
        event.preventDefault();
        setDraft(null);
        onChange(clampChannel(value + (event.key === 'ArrowUp' ? 1 : -1) * stepOf(event, 1, 10)));
      }}
    />
  );
}
