import React, {useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react';
import clsx from 'clsx';
import {message, Trans, useTrans} from '../../../i18n';
import {Button, Dialog, DialogBody, DialogFooter, DialogHeader, TextField, useDialogContext} from '../../../ui';
import {BoldIcon, ItalicIcon} from '@drime-docs/icons';
import {EngineHandle, useEngine} from '../../../engine/engine-context';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {CheckField, ColorField, FontField, MetricField, NumberField, SelectField} from './dialog-fields';
import {ColorSpec} from './color-controls';
import {requestPreview} from './home-state';
import {BULLET_PRESETS, MULTILEVEL_PRESETS, NUMBER_PRESETS} from './list-presets';
import {ListKind, pushRecent, readRecent} from './list-controls';
import {NUM_FORMAT, NUMBER_SAMPLES} from '../layout/number-formats';

const SUFF_TAB = 2;
const SUFF_SPACE = 1;
const SUFF_NONE = 0;
const ALIGN_LEFT = 1;
const ALIGN_CENTER = 2;
const ALIGN_RIGHT = 0;

const BULLETS: {symbol: string; font: string}[] = [
  {symbol: '·', font: 'Symbol'},
  {symbol: 'o', font: 'Courier New'},
  {symbol: '§', font: 'Wingdings'},
  {symbol: 'v', font: 'Wingdings'},
  {symbol: 'Ø', font: 'Wingdings'},
  {symbol: 'ü', font: 'Wingdings'},
  {symbol: '¨', font: 'Symbol'},
  {symbol: '–', font: 'Arial'},
];

const SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 36, 48, 72, 96];

interface LevelProps {
  format: number;
  text: {type: number; value: string | number}[];
  align?: number;
  fontFamily: string;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  color: 'text' | 'auto' | {color: string} | null;
  start?: number;
  numberPosition?: number;
  indentSize?: number;
  suff?: number;
  restart: boolean;
  stopTab: number | null;
}

interface FormatToken {
  start: number;
  end: number;
  index: number;
  level: number;
}

interface Session {
  type: ListKind;
  isNew: boolean;
  level: number;
  props: LevelProps;
  format: {text: string; indexes: FormatToken[]; isBullet?: boolean};
  includable: number[];
  minStart: number;
}

interface BulletChoice {
  font: string;
  symbol: string;
}

function NewBulletDialog({font: initialFont, symbol: initialSymbol}: BulletChoice) {
  const {close} = useDialogContext();
  const [font, setFont] = useState(initialFont);
  const [symbol, setSymbol] = useState(initialSymbol);
  return (
    <Dialog size="xs">
      <DialogHeader>
        <Trans message="New bullet" />
      </DialogHeader>
      <DialogBody>
        <div className="flex flex-col gap-16">
          <FontField label={<Trans message="Font" />} value={font} onChange={setFont} />
          <TextField autoFocus label={<Trans message="Symbol" />} value={symbol} maxLength={2} onChange={event => setSymbol(event.target.value)} />
          <div className="flex h-60 items-center justify-center rounded-lg bg-white text-[32px] text-black" style={{fontFamily: `'${font}'`}}>
            {symbol}
          </div>
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="text" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" disabled={!symbol} onClick={() => close({font, symbol})}>
          <Trans message="OK" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

function ListSettingsDialog({initial, kind, types}: {initial: Session; kind: ListKind; types: {value: number; label: string}[]}) {
  const {close} = useDialogContext();
  const {trans} = useTrans();
  const engine = useEngine();
  const [data, setData] = useState(initial);
  const [preview, setPreview] = useState<string | null>(null);
  const [draftFormat, setDraftFormat] = useState<string | null>(null);
  const [customBullets, setCustomBullets] = useState<BulletChoice[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const selection = useRef({start: 0, end: 0});
  const caret = useRef<number | null>(null);

  const redraw = useCallback(() => {
    void requestPreview(engine, 'homeListDialogPreview').then(images => setPreview(images[0] ?? null));
  }, [engine]);

  useEffect(redraw, [redraw]);

  useLayoutEffect(() => {
    if (caret.current !== null && inputRef.current) {
      inputRef.current.setSelectionRange(caret.current, caret.current);
      selection.current = {start: caret.current, end: caret.current};
      caret.current = null;
    }
  }, [data]);

  const set = (patch: Record<string, unknown>) => {
    void engine.client.host<Session>('homeListDialogSet', patch).then(next => {
      setData(next);
      setDraftFormat(null);
      redraw();
    });
  };

  const props = data.props;
  const isBullet = props.format === NUM_FORMAT.bullet;
  const bulletList = [...BULLETS, ...customBullets];
  const currentSymbol = isBullet ? String(props.text[0]?.value ?? '') : '';
  if (isBullet && !bulletList.some(item => item.symbol === currentSymbol && item.font === props.fontFamily)) {
    bulletList.push({symbol: currentSymbol, font: props.fontFamily});
  }

  const typeValue = isBullet ? `bullet:${currentSymbol}|${props.fontFamily}` : `fmt:${props.format}`;

  const typeOptions: {value: string; label: React.ReactNode}[] = [];
  const noneOption = {value: `fmt:${NUM_FORMAT.none}`, label: <Trans message="None" />};
  const bulletOptions = bulletList.map(item => ({
    value: `bullet:${item.symbol}|${item.font}`,
    label: (
      <span>
        <Trans message="Symbol" />: <span style={{fontFamily: `'${item.font}'`}}>{item.symbol}</span>
      </span>
    ),
  }));
  const numberOptions = [...NUMBER_SAMPLES, ...types.filter(type => !NUMBER_SAMPLES.some(basic => basic.value === type.value))].map(item => ({value: `fmt:${item.value}`, label: item.label}));
  if (kind === 0) typeOptions.push(...bulletOptions);
  else if (kind === 1) typeOptions.push(noneOption, ...numberOptions);
  else typeOptions.push(noneOption, ...numberOptions, ...bulletOptions);
  if (kind !== 1) typeOptions.push({value: 'new-bullet', label: <Trans message="New bullet" />});

  const onType = async (value: string) => {
    if (value === 'new-bullet') {
      const picked = await openEngineDialog<BulletChoice, BulletChoice>(engine, NewBulletDialog, {font: props.fontFamily || 'Symbol', symbol: currentSymbol || '·'});
      if (picked) {
        setCustomBullets(current => [...current, picked]);
        set({format: NUM_FORMAT.bullet, fontFamily: picked.font, symbol: picked.symbol});
      }
      return;
    }
    if (value.startsWith('bullet:')) {
      const [symbol, font] = value.slice(7).split('|');
      set({format: NUM_FORMAT.bullet, fontFamily: font, symbol});
    } else {
      set({format: parseInt(value.slice(4), 10), insertAt: inputRef.current?.selectionStart ?? undefined});
    }
  };

  const changeLevel = (level: number) => {
    void engine.client.host<Session>('homeListDialogLevel', level).then(next => {
      setData(next);
      setDraftFormat(null);
      redraw();
    });
  };

  const onFormatChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value;
    const next = event.target.selectionStart ?? value.length;
    const {start, end} = selection.current;
    setDraftFormat(value);
    void engine.client.host<Session>('homeListDialogFormatInput', value, start, end).then(result => {
      caret.current = next;
      setDraftFormat(null);
      setData(result);
      redraw();
    });
  };

  const snapSelection = () => {
    const input = inputRef.current;
    if (!input) return;
    const inToken = (position: number, toEnd: boolean) => {
      const token = data.format.indexes.find(item => position > item.start && position < item.end);
      return token ? (toEnd ? token.end : token.start) : undefined;
    };
    const start = input.selectionStart ?? 0;
    const end = input.selectionEnd ?? 0;
    const nextStart = inToken(start, false) ?? start;
    const nextEnd = start === end ? nextStart : inToken(end, true) ?? end;
    if (nextStart !== start || nextEnd !== end) input.setSelectionRange(nextStart, nextEnd);
    selection.current = {start: nextStart, end: nextEnd};
  };

  const includeLevel = (level: number) => {
    void engine.client.host<Session>('homeListDialogIncludeLevel', level, inputRef.current?.selectionStart ?? data.format.text.length).then(next => {
      setData(next);
      redraw();
    });
  };

  const colorChoice = props.color;
  const colorHex = colorChoice && typeof colorChoice === 'object' ? colorChoice.color : null;

  const apply = async () => {
    const info = await engine.client.host<string>('homeListDialogApply');
    if (info) pushRecent(kind, info);
    await engine.client.host('homeListDialogClose');
    close(true);
  };

  const cancel = () => {
    void engine.client.host('homeListDialogClose');
    close(false);
  };

  const typeField = <SelectField label={<Trans message="Type" />} value={typeValue} onChange={value => void onType(value)} options={typeOptions} search={kind !== 0} />;

  const alignField = (
    <SelectField
      label={<Trans message="Alignment" />}
      value={props.align}
      onChange={align => set({align})}
      options={[
        {value: ALIGN_LEFT, label: <Trans message="Left" />},
        {value: ALIGN_CENTER, label: <Trans message="Center" />},
        {value: ALIGN_RIGHT, label: <Trans message="Right" />},
      ]}
    />
  );

  const sizeField = (
    <SelectField
      label={<Trans message="Size" />}
      value={props.fontSize}
      onChange={fontSize => set({fontSize})}
      options={[{value: -1, label: <Trans message="Same as text" />}, ...SIZES.map(size => ({value: size, label: String(size)}))]}
    />
  );

  const toggles = (
    <div className="flex items-end gap-4">
      <ToggleButton label={trans(message('Bold'))} active={props.bold} onClick={() => set({bold: !props.bold})}>
        <BoldIcon size="sm" />
      </ToggleButton>
      <ToggleButton label={trans(message('Italic'))} active={props.italic} onClick={() => set({italic: !props.italic})}>
        <ItalicIcon size="sm" />
      </ToggleButton>
    </div>
  );

  const colorField = (
    <ColorField
      label={<Trans message="Color" />}
      value={colorHex}
      allowAuto
      autoActive={colorChoice === 'auto'}
      onAuto={() => set({color: 'auto'})}
      allowNone
      noneActive={colorChoice === 'text' || colorChoice === undefined}
      onNone={() => set({color: 'text'})}
      noneLabel={<Trans message="Same as text" />}
      onChange={(color: ColorSpec) => set({color})}
    />
  );

  const formatField = (
    <TextField
      label={<Trans message="Number format" />}
      inputRef={inputRef}
      value={draftFormat ?? data.format.text}
      disabled={isBullet}
      inputClassName={isBullet ? undefined : 'tabular-nums'}
      style={isBullet ? {fontFamily: `'${props.fontFamily}'`} : undefined}
      onChange={onFormatChange}
      onSelect={event => {
        const target = event.target as HTMLInputElement;
        selection.current = {start: target.selectionStart ?? 0, end: target.selectionEnd ?? 0};
      }}
      onMouseUp={snapSelection}
    />
  );

  const previewBox = (
    <div className={clsx('flex items-center justify-center overflow-hidden rounded-lg bg-white', kind === 2 ? 'h-[235px]' : 'h-[208px]')}>
      {preview && <img src={preview} alt="" className="h-full" draggable={false} />}
    </div>
  );

  return (
    <Dialog size={kind === 2 ? 'w-[780px]' : 'w-[440px]'} className="max-w-[94vw]">
      <DialogHeader>
        <Trans message="List settings" />
      </DialogHeader>
      <DialogBody className="max-h-[70vh] overflow-y-auto">
        {kind === 0 && (
          <div className="flex flex-col gap-12">
            <div className="grid grid-cols-2 gap-12">
              {typeField}
              {alignField}
              {sizeField}
              {colorField}
            </div>
            {toggles}
            {previewBox}
          </div>
        )}
        {kind === 1 && (
          <div className="flex flex-col gap-12">
            <div className="grid grid-cols-2 gap-12">
              {typeField}
              {alignField}
            </div>
            {formatField}
            <div className="grid grid-cols-2 gap-12">
              <FontField label={<Trans message="Font" />} value={props.fontFamily} onChange={fontFamily => set({fontFamily})} />
              {sizeField}
              {colorField}
              {toggles}
            </div>
            {previewBox}
          </div>
        )}
        {kind === 2 && (
          <div className="flex gap-24 max-md:flex-col">
            <div className="flex min-w-0 flex-auto flex-col gap-12">
              <div className="grid grid-cols-[1fr_120px] gap-12">
                {typeField}
                {sizeField}
              </div>
              <div className="flex items-end gap-12">
                <div className="min-w-0 flex-auto">{formatField}</div>
                {toggles}
              </div>
              {colorField}
              <div className="text-sm">
                <Trans message="Select level" />
              </div>
              <div className="flex gap-8">
                <div className="flex w-[44px] flex-shrink-0 flex-col gap-2">
                  {Array.from({length: 9}, (_, level) => (
                    <button key={level} type="button" aria-pressed={data.level === level} onClick={() => changeLevel(level)} className={clsx('h-[24px] rounded-md text-sm tabular-nums outline-none', data.level === level ? 'bg-selected' : 'hover:bg-hover')}>
                      {level + 1}
                    </button>
                  ))}
                </div>
                <div className="min-w-0 flex-auto">{previewBox}</div>
              </div>
            </div>
            <div className="flex w-[230px] flex-shrink-0 flex-col gap-12">
              <FontField label={<Trans message="Font" />} value={props.fontFamily} onChange={fontFamily => set({fontFamily})} />
              <SelectField
                label={<Trans message="Include level number" />}
                value={null}
                disabled={isBullet || data.level === 0 || !data.includable.length}
                onChange={includeLevel}
                options={data.includable.map(level => ({value: level, label: <Trans message="Level :number" values={{number: level + 1}} />}))}
              />
              <NumberField label={<Trans message="Start at" />} min={data.minStart} max={32767} step={1} disabled={isBullet} value={props.start ?? null} onChange={start => set({start})} />
              <CheckField label={<Trans message="Restart list" />} value={props.restart} disabled={data.level === 0} onChange={restart => set({restart})} />
              <div className="grid grid-cols-2 gap-8">
                {alignField}
                <MetricField label={<Trans message="at" />} min={0} value={props.numberPosition ?? null} onChange={numberPosition => set({numberPosition})} />
              </div>
              <MetricField label={<Trans message="Text indent" />} min={0} value={props.indentSize ?? null} onChange={indentSize => set({indentSize})} />
              <SelectField
                label={<Trans message="Follow number with" />}
                value={props.suff}
                onChange={suff => set({suff})}
                options={[
                  {value: SUFF_TAB, label: <Trans message="Tab character" />},
                  {value: SUFF_SPACE, label: <Trans message="Space" />},
                  {value: SUFF_NONE, label: <Trans message="None" />},
                ]}
              />
              <CheckField label={<Trans message="Add tab stop at" />} value={props.stopTab !== null} disabled={props.suff !== SUFF_TAB} onChange={checked => set({stopTab: checked ? props.indentSize ?? 12.7 : null})} />
              <MetricField label={<Trans message="Tab stop" />} min={0} disabled={props.stopTab === null || props.suff !== SUFF_TAB} value={props.stopTab} onChange={stopTab => set({stopTab})} />
            </div>
          </div>
        )}
      </DialogBody>
      <DialogFooter>
        <Button variant="text" onClick={cancel}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" onClick={() => void apply()}>
          <Trans message="OK" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

function ToggleButton({label, active, onClick, children}: {label: string; active: boolean; onClick: () => void; children: React.ReactNode}) {
  return (
    <button type="button" aria-label={label} aria-pressed={active} onClick={onClick} className={clsx('docs-press flex h-[34px] w-[34px] items-center justify-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-primary/40', active ? 'bg-selected' : 'hover:bg-hover')}>
      {children}
    </button>
  );
}

const LIBRARY: Record<ListKind, string[]> = {0: BULLET_PRESETS, 1: NUMBER_PRESETS, 2: MULTILEVEL_PRESETS};

export async function openListSettings(engine: EngineHandle, kind: ListKind) {
  const seed = readRecent(kind)[0] ?? LIBRARY[kind][1];
  const [initial, types] = await Promise.all([engine.client.host<Session>('homeListDialogOpen', kind, seed), engine.client.host<{value: number; label: string}[]>('homeListTypes')]);
  await openEngineDialog(engine, ListSettingsDialog, {initial, kind, types});
}
