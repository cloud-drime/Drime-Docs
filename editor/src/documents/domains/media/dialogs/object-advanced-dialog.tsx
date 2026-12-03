import {ReactNode, useEffect, useMemo, useState} from 'react';
import {Button, Checkbox, Dialog, DialogBody, DialogFooter, DialogHeader, Option, PillTabs, type PrimitiveValue, Radio, Select, TextField, useDialogContext} from '../../../../ui';
import {message, MessageDescriptor, Trans, useTrans} from '../../../../i18n';
import {useEngine} from '../../../../engine/engine-context';
import {
  ALIGN_H,
  ALIGN_V,
  AXIS_TYPE,
  BETWEEN_LABELS,
  CAP,
  CHART_TYPE,
  CROSSES_RULE,
  DISPLAY_UNITS,
  GRIDLINES,
  JOIN,
  LABEL_POS,
  LABELS_POSITION,
  LEGEND_POS,
  LINE_BEGIN,
  LINE_LIKE_TYPES,
  LINE_SIZE,
  RELATIVE_H,
  RELATIVE_V,
  TEXT_FIT_AUTO,
  TEXT_FIT_NO,
  TICK_LABEL_POS,
  TICK_MARK,
  TITLE_POS,
  VAL_RULE,
  WRAP,
} from '../../../../media/constants';
import {cmToMm, imgProps, mmToCm, obj, shapeProps} from '../../../../media/wire';
import {currentDrawing, drawingKind, WireDrawing, WirePosition} from '../lib/selection';
import {IconAction, NumField} from '../../../../media/parts';
import {WRAP_CHOICES} from '../../../../media/panels/shared';
import {TabPane} from '../../../../shell/engine-dialog';

type Choice = {value: number; label: MessageDescriptor};

const H_ALIGN: Choice[] = [
  {value: ALIGN_H.Left, label: message('Left')},
  {value: ALIGN_H.Center, label: message('Center')},
  {value: ALIGN_H.Right, label: message('Right')},
];
const H_RELATIVE: Choice[] = [
  {value: RELATIVE_H.Character, label: message('Character')},
  {value: RELATIVE_H.Column, label: message('Column')},
  {value: RELATIVE_H.LeftMargin, label: message('Left margin')},
  {value: RELATIVE_H.Margin, label: message('Margin')},
  {value: RELATIVE_H.Page, label: message('Page')},
  {value: RELATIVE_H.RightMargin, label: message('Right margin')},
];
const H_RELATIVE_PC: Choice[] = [
  {value: RELATIVE_H.LeftMargin, label: message('Left margin')},
  {value: RELATIVE_H.Margin, label: message('Margin')},
  {value: RELATIVE_H.Page, label: message('Page')},
  {value: RELATIVE_H.RightMargin, label: message('Right margin')},
];
const V_ALIGN: Choice[] = [
  {value: ALIGN_V.Top, label: message('Top')},
  {value: ALIGN_V.Center, label: message('Center')},
  {value: ALIGN_V.Bottom, label: message('Bottom')},
];
const V_RELATIVE: Choice[] = [
  {value: RELATIVE_V.Line, label: message('Line')},
  {value: RELATIVE_V.Margin, label: message('Margin')},
  {value: RELATIVE_V.BottomMargin, label: message('Bottom margin')},
  {value: RELATIVE_V.Paragraph, label: message('Paragraph')},
  {value: RELATIVE_V.Page, label: message('Page')},
  {value: RELATIVE_V.TopMargin, label: message('Top margin')},
];
const V_RELATIVE_PC: Choice[] = [
  {value: RELATIVE_V.Margin, label: message('Margin')},
  {value: RELATIVE_V.BottomMargin, label: message('Bottom margin')},
  {value: RELATIVE_V.Page, label: message('Page')},
  {value: RELATIVE_V.TopMargin, label: message('Top margin')},
];

const CAPS: Choice[] = [
  {value: CAP.Flat, label: message('Flat')},
  {value: CAP.Round, label: message('Round')},
  {value: CAP.Square, label: message('Square')},
];
const JOINS: Choice[] = [
  {value: JOIN.Round, label: message('Round')},
  {value: JOIN.Bevel, label: message('Bevel')},
  {value: JOIN.Miter, label: message('Miter')},
];
const ARROWS: Choice[] = [
  {value: LINE_BEGIN.None, label: message('None')},
  {value: LINE_BEGIN.Triangle, label: message('Triangle')},
  {value: LINE_BEGIN.Arrow, label: message('Arrow')},
  {value: LINE_BEGIN.Stealth, label: message('Stealth')},
  {value: LINE_BEGIN.Diamond, label: message('Diamond')},
  {value: LINE_BEGIN.Oval, label: message('Oval')},
];
const ARROW_SIZES: Choice[] = [
  {value: LINE_SIZE.small_small, label: message('Small, short')},
  {value: LINE_SIZE.small_mid, label: message('Small, medium')},
  {value: LINE_SIZE.small_large, label: message('Small, long')},
  {value: LINE_SIZE.mid_small, label: message('Medium, short')},
  {value: LINE_SIZE.mid_mid, label: message('Medium')},
  {value: LINE_SIZE.mid_large, label: message('Medium, long')},
  {value: LINE_SIZE.large_small, label: message('Large, short')},
  {value: LINE_SIZE.large_mid, label: message('Large, medium')},
  {value: LINE_SIZE.large_large, label: message('Large, long')},
];

function Pick({label, value, choices, onChange, disabled}: {label?: ReactNode; value: number | null | undefined; choices: Choice[]; onChange: (value: number) => void; disabled?: boolean}) {
  return (
    <Select className="w-full" label={label} disabled={disabled} selectedValue={value ?? undefined} onSelectionChange={(next: PrimitiveValue) => onChange(Number(next))}>
      {choices.map(choice => (
        <Option key={choice.value} value={choice.value}>
          <Trans {...choice.label} />
        </Option>
      ))}
    </Select>
  );
}

function Group({children, title}: {children: ReactNode; title?: ReactNode}) {
  return (
    <div className="flex flex-col gap-10">
      {title && <div className="text-xs font-semibold text-muted">{title}</div>}
      {children}
    </div>
  );
}

function RadioRow({name, checked, onChange, disabled, children}: {name: string; checked: boolean; onChange: () => void; disabled?: boolean; children: ReactNode}) {
  return (
    <Radio size="sm" name={name} value="on" checked={checked} disabled={disabled} onChange={onChange}>
      {children}
    </Radio>
  );
}

interface Base {
  section: {width: number; height: number; left: number; right: number; top: number; bottom: number; column: number};
  original: {width: number; height: number} | null;
}

type PositionKind = 'align' | 'pos' | 'pc';

function positionState(position: WirePosition | null | undefined, offset: number, page: number, defaults: {align: number; alignFrom: number; posFrom: number; pcFrom: number}) {
  let kind: PositionKind = 'pos';
  let {align, alignFrom, posFrom, pcFrom} = defaults;
  let value = mmToCm(offset);
  let percent = page ? parseFloat(((100 * offset) / page).toFixed(2)) : 0;
  if (position) {
    if (position.UseAlign) {
      kind = 'align';
      align = position.Align ?? align;
      alignFrom = position.RelativeFrom ?? alignFrom;
    } else if (position.Percent) {
      kind = 'pc';
      percent = position.Value ?? percent;
      pcFrom = position.RelativeFrom ?? pcFrom;
    } else {
      kind = 'pos';
      value = mmToCm(position.Value ?? offset);
      posFrom = position.RelativeFrom ?? posFrom;
    }
  }
  return {kind, align, alignFrom, value, posFrom, percent, pcFrom};
}

type PositionState = ReturnType<typeof positionState>;

function PositionFields({
  name,
  state,
  onChange,
  alignChoices,
  relativeChoices,
  pcChoices,
  alignLabel,
  relativeLabel,
  disabled,
}: {
  name: string;
  state: PositionState;
  onChange: (next: Partial<PositionState>) => void;
  alignChoices: Choice[];
  relativeChoices: Choice[];
  pcChoices: Choice[];
  alignLabel: ReactNode;
  relativeLabel: ReactNode;
  disabled?: boolean;
}) {
  return (
    <div className="grid grid-cols-2 gap-x-12 gap-y-8">
      <RadioRow name={name} checked={state.kind === 'align'} disabled={disabled} onChange={() => onChange({kind: 'align'})}>
        {alignLabel}
      </RadioRow>
      <span />
      <Pick disabled={disabled || state.kind !== 'align'} value={state.align} choices={alignChoices} onChange={align => onChange({align})} />
      <Pick disabled={disabled || state.kind !== 'align'} label={relativeLabel} value={state.alignFrom} choices={relativeChoices} onChange={alignFrom => onChange({alignFrom})} />

      <RadioRow name={name} checked={state.kind === 'pos'} disabled={disabled} onChange={() => onChange({kind: 'pos'})}>
        <Trans message="Absolute position" />
      </RadioRow>
      <span />
      <NumField value={state.value} unit="cm" min={-55.87} max={55.87} disabled={disabled || state.kind !== 'pos'} width="w-full" onChange={value => onChange({value})} />
      <Pick disabled={disabled || state.kind !== 'pos'} label={relativeLabel} value={state.posFrom} choices={relativeChoices} onChange={posFrom => onChange({posFrom})} />

      <RadioRow name={name} checked={state.kind === 'pc'} disabled={disabled} onChange={() => onChange({kind: 'pc'})}>
        <Trans message="Relative position" />
      </RadioRow>
      <span />
      <NumField value={state.percent} unit="%" min={-1000} max={1000} step={1} disabled={disabled || state.kind !== 'pc'} width="w-full" onChange={percent => onChange({percent})} />
      <Pick disabled={disabled || state.kind !== 'pc'} label={relativeLabel} value={state.pcFrom} choices={pcChoices} onChange={pcFrom => onChange({pcFrom})} />
    </div>
  );
}

function positionWire(state: PositionState, className: string) {
  if (state.kind === 'align') return obj(className, {UseAlign: true, Percent: false, RelativeFrom: state.alignFrom, Align: state.align});
  if (state.kind === 'pc') return obj(className, {UseAlign: false, Percent: true, RelativeFrom: state.pcFrom, Value: state.percent});
  return obj(className, {UseAlign: false, Percent: false, RelativeFrom: state.posFrom, Value: cmToMm(state.value)});
}

const STACKED_LABEL_TYPES: number[] = [CHART_TYPE.barStacked, CHART_TYPE.barStackedPer, CHART_TYPE.hBarStacked, CHART_TYPE.hBarStackedPer];
const CLUSTERED_LABEL_TYPES: number[] = [CHART_TYPE.barNormal, CHART_TYPE.hBarNormal];
const POINT_LABEL_TYPES: number[] = [...LINE_LIKE_TYPES, CHART_TYPE.stock, CHART_TYPE.radar, CHART_TYPE.radarMarker];
const PIE_TYPES: number[] = [CHART_TYPE.pie, CHART_TYPE.pie3d, CHART_TYPE.doughnut];
const SURFACE_TYPES: number[] = [CHART_TYPE.surfaceNormal, CHART_TYPE.surfaceWireframe, CHART_TYPE.contourNormal, CHART_TYPE.contourWireframe];
const FLAT_3D_BARS: number[] = [CHART_TYPE.barNormal3d, CHART_TYPE.barStacked3d, CHART_TYPE.barStackedPer3d, CHART_TYPE.hBarNormal3d, CHART_TYPE.hBarStacked3d, CHART_TYPE.hBarStackedPer3d, CHART_TYPE.barNormal3dPerspective];

function dataLabelChoices(type: number): Choice[] {
  const base: Choice[] = [
    {value: LABEL_POS.none, label: message('None')},
    {value: LABEL_POS.ctr, label: message('Center')},
  ];
  if (CLUSTERED_LABEL_TYPES.includes(type)) {
    base.push({value: LABEL_POS.inBase, label: message('Inner bottom')}, {value: LABEL_POS.inEnd, label: message('Inner top')}, {value: LABEL_POS.outEnd, label: message('Outer top')});
  } else if (STACKED_LABEL_TYPES.includes(type)) {
    base.push({value: LABEL_POS.inBase, label: message('Inner bottom')}, {value: LABEL_POS.inEnd, label: message('Inner top')});
  } else if (POINT_LABEL_TYPES.includes(type)) {
    base.push({value: LABEL_POS.l, label: message('Left')}, {value: LABEL_POS.r, label: message('Right')}, {value: LABEL_POS.t, label: message('Top')}, {value: LABEL_POS.b, label: message('Bottom')});
  } else if (type === CHART_TYPE.pie || type === CHART_TYPE.pie3d) {
    base.push({value: LABEL_POS.bestFit, label: message('Fit to width')}, {value: LABEL_POS.inEnd, label: message('Inner top')}, {value: LABEL_POS.outEnd, label: message('Outer top')});
  }
  return base;
}

const TICKS: Choice[] = [
  {value: TICK_MARK.None, label: message('None')},
  {value: TICK_MARK.Cross, label: message('Cross')},
  {value: TICK_MARK.In, label: message('In')},
  {value: TICK_MARK.Out, label: message('Out')},
];
const TICK_LABELS: Choice[] = [
  {value: TICK_LABEL_POS.None, label: message('None')},
  {value: TICK_LABEL_POS.Low, label: message('Low')},
  {value: TICK_LABEL_POS.High, label: message('High')},
  {value: TICK_LABEL_POS.NextTo, label: message('Next to axis')},
];
const GRIDS: Choice[] = [
  {value: GRIDLINES.none, label: message('None')},
  {value: GRIDLINES.major, label: message('Major')},
  {value: GRIDLINES.minor, label: message('Minor')},
  {value: GRIDLINES.majorMinor, label: message('Major and minor')},
];
const AXIS_TITLES: Choice[] = [
  {value: 0, label: message('None')},
  {value: 1, label: message('Rotated')},
  {value: 2, label: message('Horizontal')},
];
const HOR_AXIS_TITLES: Choice[] = [
  {value: 0, label: message('None')},
  {value: 2, label: message('No overlay')},
];
const AUTO_FIXED: Choice[] = [
  {value: VAL_RULE.auto, label: message('Auto')},
  {value: VAL_RULE.fixed, label: message('Fixed')},
];
const CROSSES: Choice[] = [
  {value: CROSSES_RULE.auto, label: message('Auto')},
  {value: CROSSES_RULE.value, label: message('Value')},
  {value: CROSSES_RULE.minValue, label: message('Minimum value')},
  {value: CROSSES_RULE.maxValue, label: message('Maximum value')},
];
const UNITS: Choice[] = [
  {value: DISPLAY_UNITS.none, label: message('None')},
  {value: DISPLAY_UNITS.HUNDREDS, label: message('Hundreds')},
  {value: DISPLAY_UNITS.THOUSANDS, label: message('Thousands')},
  {value: DISPLAY_UNITS.TEN_THOUSANDS, label: message('10,000')},
  {value: DISPLAY_UNITS.HUNDRED_THOUSANDS, label: message('100,000')},
  {value: DISPLAY_UNITS.MILLIONS, label: message('Millions')},
  {value: DISPLAY_UNITS.TEN_MILLIONS, label: message('10,000,000')},
  {value: DISPLAY_UNITS.HUNDRED_MILLIONS, label: message('100,000,000')},
  {value: DISPLAY_UNITS.BILLIONS, label: message('Billions')},
  {value: DISPLAY_UNITS.TRILLIONS, label: message('Trillions')},
];
const LABEL_POSITIONS: Choice[] = [
  {value: LABELS_POSITION.betweenDivisions, label: message('Between tick marks')},
  {value: LABELS_POSITION.byDivisions, label: message('On tick marks')},
];

type Axis = Record<string, any>;

function AxisForm({axis, onChange, flatBars, vertical}: {axis: Axis; onChange: (changes: Axis) => void; flatBars: boolean; vertical: boolean}) {
  const {trans} = useTrans();
  const isValue = axis.axisType === AXIS_TYPE.val;
  const set = (key: string) => (value: unknown) => onChange({[key]: value});
  return (
    <div className="flex flex-col gap-10">
      <Checkbox checked={!axis.Show} onChange={event => onChange({Show: !event.target.checked})}>
        <Trans message="Hide axis" />
      </Checkbox>
      <div className="grid grid-cols-2 gap-10">
        <Pick label={<Trans message="Title" />} value={axis.Label} disabled={!!axis.radar} choices={vertical ? AXIS_TITLES : HOR_AXIS_TITLES} onChange={set('Label')} />
        <Pick label={<Trans message="Gridlines" />} value={axis.Gridlines} choices={GRIDS} onChange={set('Gridlines')} />
      </div>
      {isValue ? (
        <>
          <div className="grid grid-cols-2 gap-10">
            <Pick label={<Trans message="Minimum value" />} value={axis.MinValRule} choices={AUTO_FIXED} onChange={set('MinValRule')} />
            <NumField label={<Trans message="Value" />} value={axis.MinVal ?? 0} width="w-full" disabled={axis.MinValRule !== VAL_RULE.fixed} step={1} decimals={4} onChange={set('MinVal')} />
            <Pick label={<Trans message="Maximum value" />} value={axis.MaxValRule} choices={AUTO_FIXED} onChange={set('MaxValRule')} />
            <NumField label={<Trans message="Value" />} value={axis.MaxVal ?? 0} width="w-full" disabled={axis.MaxValRule !== VAL_RULE.fixed} step={1} decimals={4} onChange={set('MaxVal')} />
            <Pick label={<Trans message="Axis crosses" />} value={axis.CrossesRule} choices={CROSSES} onChange={set('CrossesRule')} />
            <NumField label={<Trans message="Value" />} value={axis.Crosses ?? 0} width="w-full" disabled={axis.CrossesRule !== CROSSES_RULE.value} step={1} decimals={4} onChange={set('Crosses')} />
          </div>
          <div className="grid grid-cols-2 gap-10">
            <Pick label={<Trans message="Display units" />} value={axis.DispUnitsRule} choices={UNITS} onChange={set('DispUnitsRule')} />
            <div className="flex items-end pb-6">
              <Checkbox checked={!!axis.InvertValOrder} onChange={event => onChange({InvertValOrder: event.target.checked})}>
                <Trans message="Values in reverse order" />
              </Checkbox>
            </div>
            <Pick label={<Trans message="Major type" />} value={axis.MajorTickMark} choices={TICKS} onChange={set('MajorTickMark')} />
            <Pick label={<Trans message="Minor type" />} value={axis.MinorTickMark} choices={TICKS} onChange={set('MinorTickMark')} />
            <Pick label={<Trans message="Label position" />} value={axis.TickLabelsPos} choices={TICK_LABELS} onChange={set('TickLabelsPos')} />
            <div className="flex items-end gap-8 pb-6">
              <Checkbox checked={!!axis.LogScale} onChange={event => onChange({LogScale: event.target.checked ? 10 : null})}>
                <Trans message="Logarithmic scale" />
              </Checkbox>
              <NumField ariaLabel={trans(message('Base'))} value={axis.LogBase ?? 10} min={2} max={1000} step={1} decimals={0} width="w-[72px]" disabled={!axis.LogScale} onChange={set('LogBase')} />
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-10">
            <Pick label={<Trans message="Axis crosses" />} value={axis.CrossesRule} choices={CROSSES} onChange={set('CrossesRule')} />
            <NumField label={<Trans message="Value" />} value={axis.Crosses ?? 0} width="w-full" disabled={axis.CrossesRule !== CROSSES_RULE.value} step={1} decimals={4} onChange={set('Crosses')} />
            <Pick label={<Trans message="Axis position" />} value={axis.LabelsPosition} disabled={flatBars} choices={LABEL_POSITIONS} onChange={set('LabelsPosition')} />
            <div className="flex items-end pb-6">
              <Checkbox checked={!!axis.InvertCatOrder} onChange={event => onChange({InvertCatOrder: event.target.checked})}>
                <Trans message="Categories in reverse order" />
              </Checkbox>
            </div>
            <Pick label={<Trans message="Major type" />} value={axis.MajorTickMark} choices={TICKS} onChange={set('MajorTickMark')} />
            <Pick label={<Trans message="Minor type" />} value={axis.MinorTickMark} choices={TICKS} onChange={set('MinorTickMark')} />
            <Pick label={<Trans message="Label position" />} value={axis.TickLabelsPos} choices={TICK_LABELS} onChange={set('TickLabelsPos')} />
            <NumField label={<Trans message="Label distance" />} value={axis.LabelsAxisDistance ?? 100} min={0} max={1000} step={1} decimals={0} width="w-full" onChange={set('LabelsAxisDistance')} />
            <Pick
              label={<Trans message="Interval between labels" />}
              value={axis.IntervalBetweenLabelsRule}
              choices={[
                {value: BETWEEN_LABELS.auto, label: message('Auto')},
                {value: BETWEEN_LABELS.manual, label: message('Manual')},
              ]}
              onChange={set('IntervalBetweenLabelsRule')}
            />
            <NumField label={<Trans message="Value" />} value={axis.IntervalBetweenLabels ?? 1} min={1} max={10000} step={1} decimals={0} width="w-full" disabled={axis.IntervalBetweenLabelsRule !== BETWEEN_LABELS.manual} onChange={set('IntervalBetweenLabels')} />
            <NumField label={<Trans message="Interval between tick marks" />} value={axis.IntervalBetweenTick ?? 1} min={1} max={10000} step={1} decimals={0} width="w-full" onChange={set('IntervalBetweenTick')} />
          </div>
        </>
      )}
    </div>
  );
}

export function ObjectAdvancedDialog() {
  const {close} = useDialogContext();
  const engine = useEngine();
  const drawing = useMemo(() => currentDrawing(engine) as WireDrawing, [engine]);
  const kind = drawingKind(drawing);
  const isShape = kind === 'shape' || kind === 'textart';
  const isChart = kind === 'chart';
  const shape = drawing?.ShapeProperties;
  const showLines = isShape && !shape?.FromChart;

  const [base, setBase] = useState<Base | null>(null);
  const [offsets, setOffsets] = useState<{x: number; y: number} | null>(null);
  const [chart, setChart] = useState<Record<string, any> | null>(null);
  const [tab, setTab] = useState(isChart ? 'layout' : isShape ? 'shape-size' : 'size');

  useEffect(() => {
    void engine.client.host<Base>('mediaAdvancedBase').then(setBase);
    void engine.client.host<{x: number; y: number} | null>('mediaOffsets', RELATIVE_H.Column, RELATIVE_V.Paragraph).then(setOffsets);
    if (isChart) void engine.client.host<Record<string, any>>('mediaChartSettingsRead').then(setChart);
  }, [engine, isChart]);

  const [dirty, setDirty] = useState<Record<string, true>>({});
  const mark = (key: string) => setDirty(current => ({...current, [key]: true}));

  const [width, setWidth] = useState(mmToCm(drawing?.Width));
  const [height, setHeight] = useState(mmToCm(drawing?.Height));
  const [ratioLock, setRatioLock] = useState(!!drawing?.LockAspect || !!shape?.FromSmartArt);
  const ratio = (drawing?.Height ?? 0) > 0 ? (drawing!.Width ?? 0) / drawing!.Height! : 1;
  const [rotateZero, setRotateZero] = useState(false);

  const relH = drawing?.SizeRelH;
  const relV = drawing?.SizeRelV;
  const [hAbsolute, setHAbsolute] = useState(!relH);
  const [vAbsolute, setVAbsolute] = useState(!relV);
  const [hPercent, setHPercent] = useState<number>(relH?.Value ?? 100);
  const [vPercent, setVPercent] = useState<number>(relV?.Value ?? 100);
  const [hRelFrom, setHRelFrom] = useState<number>(relH?.RelativeFrom ?? RELATIVE_H.Margin);
  const [vRelFrom, setVRelFrom] = useState<number>(relV?.RelativeFrom ?? RELATIVE_V.Margin);

  const [wrap, setWrap] = useState<number>(drawing?.WrappingStyle ?? WRAP.Inline);
  const paddings = drawing?.Paddings;
  const [wrapTop, setWrapTop] = useState(mmToCm(paddings?.Top));
  const [wrapBottom, setWrapBottom] = useState(mmToCm(paddings?.Bottom));
  const [wrapLeft, setWrapLeft] = useState(mmToCm(paddings?.Left));
  const [wrapRight, setWrapRight] = useState(mmToCm(paddings?.Right));

  const sectionW = base?.section.width ?? 210;
  const sectionH = base?.section.height ?? 297;
  const [h, setH] = useState<PositionState | null>(null);
  const [v, setV] = useState<PositionState | null>(null);
  useEffect(() => {
    if (!offsets || h) return;
    setH(positionState(drawing?.PositionH, offsets.x, sectionW, {align: ALIGN_H.Left, alignFrom: RELATIVE_H.Margin, posFrom: RELATIVE_H.Column, pcFrom: RELATIVE_H.Page}));
    setV(positionState(drawing?.PositionV, offsets.y, sectionH, {align: ALIGN_V.Top, alignFrom: RELATIVE_V.Margin, posFrom: RELATIVE_V.Paragraph, pcFrom: RELATIVE_V.Page}));
  }, [offsets, drawing, sectionW, sectionH, h]);
  const [moveWithText, setMoveWithText] = useState(drawing?.PositionV?.RelativeFrom === RELATIVE_V.Line || drawing?.PositionV?.RelativeFrom === RELATIVE_V.Paragraph);
  const [overlap, setOverlap] = useState(!!drawing?.AllowOverlap);

  const stroke = shape?.Stroke;
  const [cap, setCap] = useState<number>(stroke?.Linecap ?? CAP.Flat);
  const [join, setJoin] = useState<number>(stroke?.Linejoin ?? JOIN.Round);
  const [beginStyle, setBeginStyle] = useState<number>(stroke?.Linebeginstyle ?? LINE_BEGIN.None);
  const [beginSize, setBeginSize] = useState<number>(stroke?.Linebeginsize ?? LINE_SIZE.mid_mid);
  const [endStyle, setEndStyle] = useState<number>(stroke?.Lineendstyle ?? LINE_BEGIN.None);
  const [endSize, setEndSize] = useState<number>(stroke?.Lineendsize ?? LINE_SIZE.mid_mid);

  const margins = shape?.Paddings;
  const [autofit, setAutofit] = useState(shape?.TextFitType === TEXT_FIT_AUTO);
  const [marginTop, setMarginTop] = useState(mmToCm(margins?.Top));
  const [marginBottom, setMarginBottom] = useState(mmToCm(margins?.Bottom));
  const [marginLeft, setMarginLeft] = useState(mmToCm(margins?.Left));
  const [marginRight, setMarginRight] = useState(mmToCm(margins?.Right));

  const [title, setTitle] = useState(drawing?.Title ?? '');
  const [description, setDescription] = useState(drawing?.Description ?? '');

  if (!drawing) return <Dialog size="xs">{null}</Dialog>;

  const inlineFrom = drawing.WrappingStyle === WRAP.Inline;
  const notInline = wrap !== WRAP.Inline;
  const lrLocked = ([WRAP.Inline, WRAP.Behind, WRAP.InFront, WRAP.TopAndBottom] as number[]).includes(wrap);
  const tbLocked = ([WRAP.Inline, WRAP.Behind, WRAP.InFront, WRAP.Tight, WRAP.Through] as number[]).includes(wrap);

  const setSizeWidth = (value: number) => {
    setWidth(value);
    if (ratioLock && ratio) setHeight(value / ratio);
    mark('size');
  };
  const setSizeHeight = (value: number) => {
    setHeight(value);
    if (ratioLock) setWidth(value * ratio);
    mark('size');
  };

  const tabs: {key: string; label: ReactNode}[] = [];
  if (isChart) {
    tabs.push({key: 'layout', label: <Trans message="Layout" />});
    chart?.vertAxes?.forEach((_: Axis, index: number) => tabs.push({key: `vert-${index}`, label: index === 0 ? <Trans message="Vertical axis" /> : <Trans message="Secondary vertical axis" />}));
    chart?.horAxes?.forEach((_: Axis, index: number) => tabs.push({key: `hor-${index}`, label: index === 0 ? <Trans message="Horizontal axis" /> : <Trans message="Secondary horizontal axis" />}));
  } else if (isShape) {
    tabs.push({key: 'shape-size', label: <Trans message="Size" />});
  } else {
    tabs.push({key: 'size', label: <Trans message="Size" />});
  }
  tabs.push({key: 'wrap', label: <Trans message="Text wrapping" />});
  if (notInline) tabs.push({key: 'position', label: <Trans message="Position" />});
  if (showLines) {
    tabs.push({key: 'lines', label: <Trans message="Weights and arrows" />});
    tabs.push({key: 'textbox', label: <Trans message="Text box" />});
  }
  tabs.push({key: 'alt', label: <Trans message="Alternative text" />});

  const updateAxis = (group: 'vertAxes' | 'horAxes', index: number, changes: Axis) => {
    setChart(current => {
      if (!current) return current;
      const list = [...current[group]];
      list[index] = {...list[index], ...changes};
      return {...current, [group]: list};
    });
    mark(`${group}-${index}`);
  };

  const buildProps = () => {
    const fields: Record<string, unknown> = {};
    if (dirty.size && !isShape && !isChart) {
      fields.Width = cmToMm(width);
      fields.Height = cmToMm(height);
      fields.ResetCrop = false;
      if (rotateZero) fields.Rot = 0;
    }
    if (dirty.lock) fields.LockAspect = ratioLock;
    if (dirty.shapeSize && isShape) {
      if (hAbsolute) {
        fields.Width = cmToMm(width);
        fields.SizeRelH = undefined;
      } else {
        fields.SizeRelH = obj('CImagePositionH', {Value: hPercent, RelativeFrom: hRelFrom});
      }
      if (vAbsolute) {
        fields.Height = cmToMm(height);
        fields.SizeRelV = undefined;
      } else {
        fields.SizeRelV = obj('CImagePositionV', {Value: vPercent, RelativeFrom: vRelFrom});
      }
    }
    if (dirty.wrap) fields.WrappingStyle = wrap;
    if (dirty.wrapMargins) fields.Paddings = obj('asc_CPaddings', {Top: cmToMm(wrapTop), Bottom: cmToMm(wrapBottom), Left: cmToMm(wrapLeft), Right: cmToMm(wrapRight)});
    if (dirty.posH && h) fields.PositionH = positionWire(h, 'CImagePositionH');
    if (dirty.posV && v) fields.PositionV = positionWire(v, 'CImagePositionV');
    if (dirty.overlap) fields.AllowOverlap = overlap;
    if (inlineFrom && dirty.wrap && notInline && offsets) {
      if (!fields.PositionH) fields.PositionH = obj('CImagePositionH', {UseAlign: false, Percent: false, RelativeFrom: RELATIVE_H.Column, Value: offsets.x});
      if (!fields.PositionV) fields.PositionV = obj('CImagePositionV', {UseAlign: false, Percent: false, RelativeFrom: RELATIVE_V.Paragraph, Value: offsets.y});
    }
    if (isShape) {
      const shapeFields: Record<string, unknown> = {};
      if (dirty.lines) {
        shapeFields.Stroke = obj('asc_CStroke', {Linecap: cap, Linejoin: join, Linebeginstyle: beginStyle, Linebeginsize: beginSize, Lineendstyle: endStyle, Lineendsize: endSize});
      }
      if (dirty.margins) shapeFields.Paddings = obj('asc_CPaddings', {Top: cmToMm(marginTop), Bottom: cmToMm(marginBottom), Left: cmToMm(marginLeft), Right: cmToMm(marginRight)});
      if (dirty.autofit) shapeFields.TextFitType = autofit ? TEXT_FIT_AUTO : TEXT_FIT_NO;
      if (Object.keys(shapeFields).length) fields.ShapeProperties = shapeProps(shapeFields);
    }
    if (dirty.title) fields.Title = title;
    if (dirty.description) fields.Description = description;
    return fields;
  };

  const save = async () => {
    const fields = buildProps();
    if (isChart && chart) {
      const changesOf = (group: 'vertAxes' | 'horAxes') => (chart[group] as Axis[]).map((axis, index) => (dirty[`${group}-${index}`] ? axis : {}));
      await engine.client.host(
        'mediaChartSettingsApply',
        {
          type: chart.type,
          title: chart.title,
          legendPos: chart.legendPos,
          dataLabelsPos: chart.dataLabelsPos,
          showSerName: chart.showSerName,
          showCatName: chart.showCatName,
          showVal: chart.showVal,
          separator: chart.separator,
          ...(LINE_LIKE_TYPES.includes(chart.type) ? {line: chart.lines !== undefined ? chart.lines !== 0 : chart.line, smooth: chart.lines === 2 || (chart.lines === undefined && chart.smooth), showMarker: chart.showMarker} : {}),
          vertAxes: changesOf('vertAxes'),
          horAxes: changesOf('horAxes'),
        },
        imgProps(fields),
      );
    } else if (Object.keys(fields).length) {
      await engine.client.call('ImgApply', imgProps(fields));
    }
    close();
  };

  const dialogTitle = kind === 'image' ? <Trans message="Image advanced settings" /> : isChart ? <Trans message="Chart advanced settings" /> : <Trans message="Shape advanced settings" />;
  const lineChart = isChart && chart && LINE_LIKE_TYPES.includes(chart.type);
  const noLabels = isChart && chart && SURFACE_TYPES.includes(chart.type);
  const flatBars = isChart && !!chart && FLAT_3D_BARS.includes(chart.type);
  const noAxes = isChart && !!chart && PIE_TYPES.includes(chart.type);

  return (
    <Dialog size="w-[640px]">
      <DialogHeader>{dialogTitle}</DialogHeader>
      <DialogBody>
        <div className="docs-scrollbar mb-14 overflow-x-auto pb-2">
          <PillTabs size="sm" value={tab} onChange={setTab} items={tabs.filter(item => !(noAxes && (item.key.startsWith('vert-') || item.key.startsWith('hor-'))))} />
        </div>
        <div className="grid">
          <TabPane active={tab === 'size'}>
            <Group>
              <div className="flex items-end gap-10">
                <NumField label={<Trans message="Width" />} value={width} unit="cm" min={0} max={55.88} width="w-[132px]" onChange={setSizeWidth} />
                <NumField label={<Trans message="Height" />} value={height} unit="cm" min={0} max={55.88} width="w-[132px]" onChange={setSizeHeight} />
                <Button
                  className="!h-42"
                  variant="outline"
                  disabled={!base?.original || !drawing.ImageUrl}
                  onClick={() => {
                    if (!base?.original) return;
                    setWidth(mmToCm(base.original.width));
                    setHeight(mmToCm(base.original.height));
                    setRotateZero(true);
                    mark('size');
                  }}
                >
                  <Trans message="Actual size" />
                </Button>
              </div>
              <Checkbox
                checked={ratioLock}
                onChange={event => {
                  setRatioLock(event.target.checked);
                  mark('lock');
                }}
              >
                <Trans message="Constant proportions" />
              </Checkbox>
            </Group>
          </TabPane>
          <TabPane active={tab === 'shape-size'}>
            <Group>
              <div className="grid grid-cols-2 gap-x-12 gap-y-10">
                <RadioRow name="adv-width" checked={hAbsolute} onChange={() => (setHAbsolute(true), mark('shapeSize'))}>
                  <Trans message="Absolute width" />
                </RadioRow>
                <NumField value={width} unit="cm" min={0} max={55.88} width="w-full" disabled={!hAbsolute} onChange={value => (setSizeWidth(value), mark('shapeSize'))} />
                <RadioRow name="adv-width" checked={!hAbsolute} disabled={!!shape?.FromSmartArt} onChange={() => (setHAbsolute(false), mark('shapeSize'))}>
                  <Trans message="Relative width" />
                </RadioRow>
                <div className="grid grid-cols-2 gap-6">
                  <NumField value={hPercent} unit="%" min={1} max={1000} step={1} decimals={0} width="w-full" disabled={hAbsolute} onChange={value => (setHPercent(value), mark('shapeSize'))} />
                  <Pick disabled={hAbsolute} value={hRelFrom} choices={H_RELATIVE_PC} onChange={value => (setHRelFrom(value), mark('shapeSize'))} />
                </div>
                <RadioRow name="adv-height" checked={vAbsolute} onChange={() => (setVAbsolute(true), mark('shapeSize'))}>
                  <Trans message="Absolute height" />
                </RadioRow>
                <NumField value={height} unit="cm" min={0} max={55.88} width="w-full" disabled={!vAbsolute} onChange={value => (setSizeHeight(value), mark('shapeSize'))} />
                <RadioRow name="adv-height" checked={!vAbsolute} disabled={!!shape?.FromSmartArt} onChange={() => (setVAbsolute(false), mark('shapeSize'))}>
                  <Trans message="Relative height" />
                </RadioRow>
                <div className="grid grid-cols-2 gap-6">
                  <NumField value={vPercent} unit="%" min={1} max={1000} step={1} decimals={0} width="w-full" disabled={vAbsolute} onChange={value => (setVPercent(value), mark('shapeSize'))} />
                  <Pick disabled={vAbsolute} value={vRelFrom} choices={V_RELATIVE_PC} onChange={value => (setVRelFrom(value), mark('shapeSize'))} />
                </div>
              </div>
              <Checkbox
                checked={ratioLock}
                disabled={!hAbsolute || !vAbsolute || !!shape?.FromSmartArt}
                onChange={event => {
                  setRatioLock(event.target.checked);
                  mark('lock');
                }}
              >
                <Trans message="Lock aspect ratio" />
              </Checkbox>
            </Group>
          </TabPane>
          <TabPane active={tab === 'wrap'}>
            <Group>
              <div className="flex flex-wrap gap-4">
                {WRAP_CHOICES.map(choice => (
                  <IconAction key={choice.value} label={choice.label} active={wrap === choice.value} disabled={!!drawing.FromGroup} onClick={() => (setWrap(choice.value), mark('wrap'))}>
                    {choice.icon}
                  </IconAction>
                ))}
              </div>
              <Group title={<Trans message="Distance from text" />}>
                <div className="grid grid-cols-2 gap-10">
                  <NumField label={<Trans message="Top" />} value={wrapTop} unit="cm" min={0} max={55.87} width="w-full" disabled={tbLocked} onChange={value => (setWrapTop(value), mark('wrapMargins'))} />
                  <NumField label={<Trans message="Bottom" />} value={wrapBottom} unit="cm" min={0} max={55.87} width="w-full" disabled={tbLocked} onChange={value => (setWrapBottom(value), mark('wrapMargins'))} />
                  <NumField label={<Trans message="Left" />} value={wrapLeft} unit="cm" min={0} max={55.87} width="w-full" disabled={lrLocked} onChange={value => (setWrapLeft(value), mark('wrapMargins'))} />
                  <NumField label={<Trans message="Right" />} value={wrapRight} unit="cm" min={0} max={55.87} width="w-full" disabled={lrLocked} onChange={value => (setWrapRight(value), mark('wrapMargins'))} />
                </div>
              </Group>
            </Group>
          </TabPane>
          {h && v && (
            <TabPane active={tab === 'position'}>
              <Group>
                <Group title={<Trans message="Horizontal" />}>
                  <PositionFields name="adv-pos-h" state={h} alignChoices={H_ALIGN} relativeChoices={H_RELATIVE} pcChoices={H_RELATIVE_PC} alignLabel={<Trans message="Alignment" />} relativeLabel={<Trans message="To the right of" />} onChange={next => (setH(current => ({...current!, ...next})), mark('posH'))} />
                </Group>
                <Group title={<Trans message="Vertical" />}>
                  <PositionFields
                    name="adv-pos-v"
                    state={v}
                    alignChoices={V_ALIGN}
                    relativeChoices={V_RELATIVE}
                    pcChoices={V_RELATIVE_PC}
                    alignLabel={<Trans message="Alignment" />}
                    relativeLabel={<Trans message="Below" />}
                    onChange={next => {
                      setV(current => ({...current!, ...next}));
                      if (next.kind === 'pc') setMoveWithText(false);
                      else if (next.alignFrom !== undefined || next.posFrom !== undefined) setMoveWithText((next.alignFrom ?? next.posFrom) === RELATIVE_V.Line || (next.alignFrom ?? next.posFrom) === RELATIVE_V.Paragraph);
                      mark('posV');
                    }}
                  />
                </Group>
                <div className="flex gap-16">
                  <Checkbox
                    checked={moveWithText}
                    disabled={v.kind === 'pc'}
                    onChange={event => {
                      setMoveWithText(event.target.checked);
                      const from = event.target.checked ? RELATIVE_V.Paragraph : RELATIVE_V.Page;
                      setV(current => (current!.kind === 'align' ? {...current!, alignFrom: from} : {...current!, posFrom: from}));
                      mark('posV');
                    }}
                  >
                    <Trans message="Move object with text" />
                  </Checkbox>
                  <Checkbox
                    checked={overlap}
                    onChange={event => {
                      setOverlap(event.target.checked);
                      mark('overlap');
                    }}
                  >
                    <Trans message="Allow overlap" />
                  </Checkbox>
                </div>
              </Group>
            </TabPane>
          )}
          <TabPane active={tab === 'lines'}>
            <Group>
              <div className="grid grid-cols-2 gap-10">
                <Pick label={<Trans message="Cap type" />} value={cap} choices={CAPS} onChange={value => (setCap(value), mark('lines'))} />
                <Pick label={<Trans message="Join type" />} value={join} choices={JOINS} onChange={value => (setJoin(value), mark('lines'))} />
              </div>
              <Group title={<Trans message="Arrows" />}>
                <div className="grid grid-cols-2 gap-10">
                  <Pick label={<Trans message="Begin style" />} disabled={!shape?.CanChangeArrows} value={beginStyle} choices={ARROWS} onChange={value => (setBeginStyle(value), mark('lines'))} />
                  <Pick label={<Trans message="End style" />} disabled={!shape?.CanChangeArrows} value={endStyle} choices={ARROWS} onChange={value => (setEndStyle(value), mark('lines'))} />
                  <Pick label={<Trans message="Begin size" />} disabled={!shape?.CanChangeArrows || beginStyle === LINE_BEGIN.None} value={beginSize} choices={ARROW_SIZES} onChange={value => (setBeginSize(value), mark('lines'))} />
                  <Pick label={<Trans message="End size" />} disabled={!shape?.CanChangeArrows || endStyle === LINE_BEGIN.None} value={endSize} choices={ARROW_SIZES} onChange={value => (setEndSize(value), mark('lines'))} />
                </div>
              </Group>
            </Group>
          </TabPane>
          <TabPane active={tab === 'textbox'}>
            <Group>
              <Checkbox
                checked={autofit}
                disabled={!!shape?.FromSmartArtInternal}
                onChange={event => {
                  setAutofit(event.target.checked);
                  mark('autofit');
                }}
              >
                <Trans message="Resize shape to fit text" />
              </Checkbox>
              <Group title={<Trans message="Margins" />}>
                <div className="grid grid-cols-2 gap-10">
                  <NumField label={<Trans message="Top" />} value={marginTop} unit="cm" min={0} max={55.87} width="w-full" onChange={value => (setMarginTop(value), mark('margins'))} />
                  <NumField label={<Trans message="Bottom" />} value={marginBottom} unit="cm" min={0} max={55.87} width="w-full" onChange={value => (setMarginBottom(value), mark('margins'))} />
                  <NumField label={<Trans message="Left" />} value={marginLeft} unit="cm" min={0} max={55.87} width="w-full" onChange={value => (setMarginLeft(value), mark('margins'))} />
                  <NumField label={<Trans message="Right" />} value={marginRight} unit="cm" min={0} max={55.87} width="w-full" onChange={value => (setMarginRight(value), mark('margins'))} />
                </div>
              </Group>
            </Group>
          </TabPane>
          <TabPane active={tab === 'alt'}>
            <Group>
              <TextField
                label={<Trans message="Title" />}
                value={title}
                onChange={event => {
                  setTitle(event.target.value);
                  mark('title');
                }}
              />
              <TextField
                label={<Trans message="Description" />}
                inputElementType="textarea"
                rows={5}
                value={description}
                onChange={event => {
                  setDescription(event.target.value);
                  mark('description');
                }}
              />
            </Group>
          </TabPane>
          {chart && (
            <TabPane active={tab === 'layout'}>
              <Group>
                <div className="grid grid-cols-2 gap-10">
                  <Pick
                    label={<Trans message="Chart title" />}
                    value={chart.title}
                    choices={[
                      {value: TITLE_POS.none, label: message('None')},
                      {value: TITLE_POS.overlay, label: message('Overlay')},
                      {value: TITLE_POS.noOverlay, label: message('No overlay')},
                    ]}
                    onChange={value => setChart(current => ({...current!, title: value}))}
                  />
                  <Pick
                    label={<Trans message="Legend" />}
                    value={chart.legendPos}
                    choices={[
                      {value: LEGEND_POS.none, label: message('None')},
                      {value: LEGEND_POS.bottom, label: message('Bottom')},
                      {value: LEGEND_POS.top, label: message('Top')},
                      {value: LEGEND_POS.right, label: message('Right')},
                      {value: LEGEND_POS.left, label: message('Left')},
                      {value: LEGEND_POS.leftOverlay, label: message('Left overlay')},
                      {value: LEGEND_POS.rightOverlay, label: message('Right overlay')},
                    ]}
                    onChange={value => setChart(current => ({...current!, legendPos: value}))}
                  />
                </div>
                <Group title={<Trans message="Data labels" />}>
                  <Pick disabled={!!noLabels} value={dataLabelChoices(chart.type).some(item => item.value === chart.dataLabelsPos) ? chart.dataLabelsPos : LABEL_POS.ctr} choices={dataLabelChoices(chart.type)} onChange={value => setChart(current => ({...current!, dataLabelsPos: value}))} />
                  <div className="flex gap-16">
                    <Checkbox checked={chart.showSerName} onChange={event => setChart(current => ({...current!, showSerName: event.target.checked}))}>
                      <Trans message="Series name" />
                    </Checkbox>
                    <Checkbox checked={chart.showCatName} onChange={event => setChart(current => ({...current!, showCatName: event.target.checked}))}>
                      <Trans message="Category name" />
                    </Checkbox>
                    <Checkbox checked={chart.showVal} onChange={event => setChart(current => ({...current!, showVal: event.target.checked}))}>
                      <Trans message="Value" />
                    </Checkbox>
                  </div>
                  <TextField label={<Trans message="Data labels separator" />} value={chart.separator} onChange={event => setChart(current => ({...current!, separator: event.target.value}))} />
                </Group>
                {lineChart && (
                  <div className="grid grid-cols-2 gap-10">
                    <Pick
                      label={<Trans message="Lines" />}
                      value={chart.lines ?? (chart.line ? (chart.smooth ? 2 : 1) : 0)}
                      choices={[
                        {value: 0, label: message('None')},
                        {value: 1, label: message('Straight')},
                        {value: 2, label: message('Smooth')},
                      ]}
                      onChange={value => setChart(current => ({...current!, lines: value}))}
                    />
                    <div className="flex items-end pb-6">
                      <Checkbox checked={chart.showMarker} onChange={event => setChart(current => ({...current!, showMarker: event.target.checked}))}>
                        <Trans message="Markers" />
                      </Checkbox>
                    </div>
                  </div>
                )}
              </Group>
            </TabPane>
          )}
          {!noAxes &&
            chart?.vertAxes?.map((axis: Axis, index: number) => (
              <TabPane key={`vert-${index}`} active={tab === `vert-${index}`}>
                <AxisForm axis={axis} vertical flatBars={!!flatBars} onChange={changes => updateAxis('vertAxes', index, changes)} />
              </TabPane>
            ))}
          {!noAxes &&
            chart?.horAxes?.map((axis: Axis, index: number) => (
              <TabPane key={`hor-${index}`} active={tab === `hor-${index}`}>
                <AxisForm axis={axis} vertical={false} flatBars={!!flatBars} onChange={changes => updateAxis('horAxes', index, changes)} />
              </TabPane>
            ))}
        </div>
      </DialogBody>
      <DialogFooter>
        <Button onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" onClick={save}>
          <Trans message="OK" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
