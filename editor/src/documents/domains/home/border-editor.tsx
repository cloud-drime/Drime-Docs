import {ReactNode} from 'react';
import clsx from 'clsx';
import {message, MessageDescriptor, Trans, useTrans} from '../../../i18n';
import {Tooltip} from '../../../ui';
import {SelectField, ColorField} from './dialog-fields';
import {ColorSpec} from './color-controls';

export type Side = 'left' | 'top' | 'right' | 'bottom' | 'between';

interface BorderSpec {
  value: number;
  size: number;
  space?: number | null;
  color: ColorSpec | null;
}

export type Borders = Record<Side, BorderSpec | null>;

const NONE: BorderSpec = {value: 0, size: 0, color: null};
const SIDES: Side[] = ['left', 'top', 'right', 'bottom', 'between'];

const BORDER_SIZES = [0, 0.5, 1, 1.5, 2.25, 3, 4.5, 6];

const MM_PER_PT = 25.4 / 72;

export function bordersFromPlain(plain: Borders | null | undefined): Borders {
  const empty = {left: null, top: null, right: null, bottom: null, between: null};
  return plain ?? empty;
}

function isOn(border: BorderSpec | null) {
  return !!border && border.value === 1;
}

const PRESETS: {sides: string; tip: MessageDescriptor; draw: string}[] = [
  {sides: 'lrtb', tip: message('Set outer border only'), draw: 'M4 4h16v16H4z'},
  {sides: 'lrtbm', tip: message('Set outer border and all inner lines'), draw: 'M4 4h16v16H4zM4 12h16'},
  {sides: '', tip: message('Set no borders'), draw: 'M4 4h16v16H4z'},
  {sides: 'l', tip: message('Set left border only'), draw: 'M4 4v16'},
  {sides: 'r', tip: message('Set right border only'), draw: 'M20 4v16'},
  {sides: 't', tip: message('Set top border only'), draw: 'M4 4h16'},
  {sides: 'm', tip: message('Set horizontal inner lines only'), draw: 'M4 12h16'},
  {sides: 'b', tip: message('Set bottom border only'), draw: 'M4 20h16'},
];

const LETTER: Record<Side, string> = {left: 'l', top: 't', right: 'r', bottom: 'b', between: 'm'};

const SIDE_LABEL: Record<Side, MessageDescriptor> = {
  left: message('Left border'),
  top: message('Top border'),
  right: message('Right border'),
  bottom: message('Bottom border'),
  between: message('Horizontal borders'),
};

export interface BorderDraft {
  borders: Partial<Record<Side, BorderSpec>>;
  sizePt: number;
  color: ColorSpec;
}

export function BorderEditor({
  original,
  draft,
  onDraft,
  shade,
  onShade,
}: {
  original: Borders;
  draft: BorderDraft;
  onDraft: (next: BorderDraft) => void;
  shade: {value: string | null; none: boolean};
  onShade: (next: ColorSpec | 'transparent') => void;
}) {
  const {trans} = useTrans();
  const merged = (side: Side) => (draft.borders[side] !== undefined ? draft.borders[side]! : original[side]);
  const line = (visible: boolean): BorderSpec => (visible && draft.sizePt > 0 ? {value: 1, size: draft.sizePt * MM_PER_PT, color: draft.color} : NONE);

  const setSide = (side: Side, border: BorderSpec) => onDraft({...draft, borders: {...draft.borders, [side]: border}});

  const applyPreset = (sides: string) => {
    const borders: Partial<Record<Side, BorderSpec>> = {...draft.borders};
    SIDES.forEach(side => {
      borders[side] = line(sides.includes(LETTER[side]));
    });
    onDraft({...draft, borders});
  };

  const paint = (side: Side) => {
    const current = merged(side);
    setSide(side, isOn(current) && draft.sizePt > 0 ? NONE : line(true));
  };

  const edge = (side: Side, position: string, horizontal: boolean) => {
    const border = merged(side);
    const on = isOn(border);
    return (
      <button
        type="button"
        data-side={side}
        aria-label={trans(SIDE_LABEL[side])}
        aria-pressed={on}
        onClick={() => paint(side)}
        className={clsx('absolute flex items-center justify-center outline-none hover:bg-hover focus-visible:bg-hover', position)}
      >
        <span
          className={clsx('block', on ? 'bg-main' : 'bg-divider')}
          style={horizontal ? {width: '100%', height: on ? Math.max(2, (border!.size / MM_PER_PT) * 1.5) : 1} : {height: '100%', width: on ? Math.max(2, (border!.size / MM_PER_PT) * 1.5) : 1}}
        />
      </button>
    );
  };

  return (
    <div className="flex gap-24 max-sm:flex-col">
      <div className="flex w-[220px] flex-col gap-12">
        <SelectField
          label={<Trans message="Border size" />}
          value={draft.sizePt}
          onChange={sizePt => onDraft({...draft, sizePt})}
          options={BORDER_SIZES.map(size => ({value: size, label: size === 0 ? <Trans message="No borders" /> : `${size} pt`}))}
        />
        <ColorField
          label={<Trans message="Border color" />}
          value={typeof draft.color === 'object' ? (draft.color as {color: string}).color : draft.color === 'auto' ? null : (draft.color as string)}
          allowAuto
          autoActive={draft.color === 'auto'}
          onAuto={() => onDraft({...draft, color: 'auto'})}
          onChange={color => onDraft({...draft, color})}
        />
        <ColorField
          label={<Trans message="Background color" />}
          value={shade.value}
          allowNone
          noneActive={shade.none}
          onNone={() => onShade('transparent')}
          onChange={color => onShade(color)}
        />
      </div>
      <div className="flex flex-auto flex-col gap-12">
        <p className="text-sm text-muted">
          <Trans message="Click on the diagram or use the buttons to select borders" />
        </p>
        <div className="flex items-center gap-20">
          <div className="relative h-[140px] w-[180px] flex-shrink-0 bg-paper">
            <div className="absolute inset-x-[14px] top-[30px] flex flex-col gap-[6px] opacity-40" aria-hidden>
              <span className="block h-[2px] bg-main" />
              <span className="block h-[2px] bg-main" />
              <span className="block h-[2px] bg-main" />
            </div>
            <div className="absolute inset-x-[14px] bottom-[30px] flex flex-col gap-[6px] opacity-40" aria-hidden>
              <span className="block h-[2px] bg-main" />
              <span className="block h-[2px] bg-main" />
              <span className="block h-[2px] bg-main" />
            </div>
            {edge('top', 'left-[6px] right-[6px] top-0 h-[12px]', true)}
            {edge('bottom', 'left-[6px] right-[6px] bottom-0 h-[12px]', true)}
            {edge('left', 'top-[6px] bottom-[6px] left-0 w-[12px]', false)}
            {edge('right', 'top-[6px] bottom-[6px] right-0 w-[12px]', false)}
            {edge('between', 'left-[6px] right-[6px] top-[64px] h-[12px]', true)}
          </div>
          <div className="grid grid-cols-4 gap-4">
            {PRESETS.map(preset => (
              <PresetButton key={preset.sides || 'none'} label={<Trans {...preset.tip} />} ariaLabel={trans(preset.tip)} draw={preset.draw} muted={preset.sides === ''} onClick={() => applyPreset(preset.sides)} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function PresetButton({label, ariaLabel, draw, muted, onClick}: {label: ReactNode; ariaLabel: string; draw: string; muted?: boolean; onClick: () => void}) {
  return (
    <Tooltip label={label} placement="top">
      <button type="button" aria-label={ariaLabel} className="docs-press flex h-34 w-34 items-center justify-center rounded-lg bg-hover outline-none hover:bg-selected focus-visible:ring-2 focus-visible:ring-primary/40" onClick={onClick}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden>
          {muted && <path d="M4 4h16v16H4z" stroke="currentColor" opacity="0.3" />}
          {!muted && <path d={draw} />}
        </svg>
      </button>
    </Tooltip>
  );
}
