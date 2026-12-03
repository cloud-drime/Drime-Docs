import {useState} from 'react';
import {message, Trans, useTrans} from '../../../i18n';
import {Button, Dialog, DialogBody, DialogFooter, DialogHeader, PillTabs, SegmentedControl, useDialogContext} from '../../../ui';
import {EngineHandle, useEngine} from '../../../engine/engine-context';
import {openEngineDialog, TabPane} from '../../../shell/engine-dialog';
import {CheckField, FontField, MetricField, NumberField, SelectField} from './dialog-fields';
import {BorderDraft, BorderEditor, Borders, bordersFromPlain} from './border-editor';
import {ColorSpec} from './color-controls';

const DROP_NONE = 0;
const DROP_IN_TEXT = 1;
const DROP_IN_MARGIN = 2;

const WRAP_NONE = 0;
const WRAP_INLINE = 1;
const WRAP_FLOW = 2;
const RULE_AUTO = 0;
const RULE_EXACT = 1;
const RULE_LEAST = 2;
const ANCHOR_MARGIN = 2;
const ANCHOR_PAGE = 1;
const ANCHOR_TEXT = 0;
const ALIGN_START = 0;
const ALIGN_CENTER = 1;
const ALIGN_END = 2;

interface FrameProps {
  isFrame: boolean;
  exists: boolean;
  dropCap: number;
  lines: number | null;
  hSpace: number | null;
  vSpace: number | null;
  wrap?: number;
  w?: number;
  h?: number;
  hRule?: number;
  x?: number;
  y?: number;
  xAlign?: number;
  yAlign?: number;
  hAnchor?: number;
  vAnchor?: number;
  fontFamily: string;
  borders: Borders | null;
  shade: {color?: {color: string} | string | null; none?: boolean};
}

type TabKey = 'frame' | 'dropcap' | 'borders' | 'margins';

function DropCapDialog({initial, isFrame}: {initial: FrameProps; isFrame: boolean}) {
  const {close} = useDialogContext();
  const {trans} = useTrans();
  const engine = useEngine();
  const [form, setForm] = useState(initial);
  const [change, setChange] = useState<Record<string, any>>({});
  const [tab, setTab] = useState<TabKey>(isFrame ? 'frame' : 'dropcap');
  const [border, setBorder] = useState<BorderDraft>({borders: {}, sizePt: 1, color: 'auto'});
  const [margins, setMargins] = useState(() => ({
    left: initial.borders?.left?.space ?? 0,
    top: initial.borders?.top?.space ?? 0,
    right: initial.borders?.right?.space ?? 0,
    bottom: initial.borders?.bottom?.space ?? 0,
  }));

  const patch = (next: Partial<FrameProps>, sent?: Record<string, any>) => {
    setForm(current => ({...current, ...next}));
    setChange(current => ({...current, ...(sent ?? next)}));
  };

  const dropValue = form.dropCap ?? DROP_NONE;
  const wrap = form.wrap ?? WRAP_NONE;
  const off = isFrame ? wrap === WRAP_NONE : dropValue === DROP_NONE;

  const shadeColor = form.shade.color;
  const shadeHex = shadeColor && typeof shadeColor === 'object' ? shadeColor.color : (shadeColor as string | null) ?? null;
  const setShade = (next: ColorSpec | 'transparent') => {
    if (next === 'transparent') patch({shade: {color: null, none: true}}, {shade: 'transparent'});
    else patch({shade: {color: next, none: false}}, {shade: next});
  };

  const setMargin = (side: keyof typeof margins, value: number) => {
    setMargins(current => ({...current, [side]: value}));
    setChange(current => ({...current, margins: {...(current.margins ?? {}), [side]: value}}));
  };

  const tabs: {key: TabKey; label: string}[] = isFrame
    ? [
        {key: 'frame', label: trans(message('Frame'))},
        {key: 'borders', label: trans(message('Borders & fill'))},
        {key: 'margins', label: trans(message('Margins'))},
      ]
    : [
        {key: 'dropcap', label: trans(message('Drop cap'))},
        {key: 'borders', label: trans(message('Borders & fill'))},
        {key: 'margins', label: trans(message('Margins'))},
      ];

  const apply = () => {
    const sent = {...change};
    if (Object.keys(border.borders).length) sent.borders = border.borders;
    void engine.client.host('homeDropCapApply', sent, initial, isFrame);
    close(true);
  };

  const horizontalSpecific = form.xAlign === undefined || form.xAlign === null;
  const verticalSpecific = form.yAlign === undefined || form.yAlign === null;

  return (
    <Dialog size="w-[620px]" className="max-w-[94vw]">
      <DialogHeader>{isFrame ? <Trans message="Frame advanced settings" /> : <Trans message="Drop cap advanced settings" />}</DialogHeader>
      <DialogBody>
        <div className="flex flex-col gap-20">
          <PillTabs items={tabs} value={tab} onChange={value => setTab(value as TabKey)} size="sm" />

          <div className="grid">
          {!isFrame && (
            <TabPane active={tab === 'dropcap'}>
            <div className="flex flex-col gap-16">
              <SegmentedControl
                size="md"
                aria-label={trans(message('Drop cap'))}
                value={dropValue}
                onChange={next => patch({dropCap: next}, {dropCap: next})}
                options={[
                  {value: DROP_NONE, label: <Trans message="None" />},
                  {value: DROP_IN_TEXT, label: <Trans message="In text" />},
                  {value: DROP_IN_MARGIN, label: <Trans message="In margin" />},
                ]}
              />
              <div className="grid grid-cols-2 gap-x-16 gap-y-12">
                <FontField label={<Trans message="Font" />} value={form.fontFamily} disabled={off} onChange={fontFamily => patch({fontFamily}, {fontFamily})} />
                <NumberField label={<Trans message="Height in rows" />} min={1} max={10} step={1} disabled={off} value={form.lines} onChange={lines => patch({lines}, {lines})} />
                <MetricField label={<Trans message="Distance from text" />} min={0} max={55.88} disabled={off} value={form.hSpace} onChange={hSpace => patch({hSpace}, {hSpace})} />
              </div>
            </div>
            </TabPane>
          )}

          {isFrame && (
            <TabPane active={tab === 'frame'}>
            <div className="flex flex-col gap-16">
              <SegmentedControl
                size="md"
                aria-label={trans(message('Frame'))}
                value={wrap}
                onChange={next => patch({wrap: next}, {wrap: next})}
                options={[
                  {value: WRAP_NONE, label: <Trans message="None" />},
                  {value: WRAP_INLINE, label: <Trans message="Inline frame" />},
                  {value: WRAP_FLOW, label: <Trans message="Flow frame" />},
                ]}
              />
              <div className="grid grid-cols-2 gap-x-16 gap-y-12">
                <SelectField
                  label={<Trans message="Width" />}
                  disabled={off}
                  value={form.w === undefined ? 0 : 1}
                  onChange={next => patch({w: next === 0 ? undefined : form.w ?? 50}, {w: next === 0 ? null : form.w ?? 50})}
                  options={[
                    {value: 0, label: <Trans message="Auto" />},
                    {value: 1, label: <Trans message="Exactly" />},
                  ]}
                />
                <MetricField label={<Trans message="Width" />} min={0} disabled={off || form.w === undefined} value={form.w ?? null} onChange={w => patch({w}, {w})} />
                <SelectField
                  label={<Trans message="Height" />}
                  disabled={off}
                  value={form.hRule ?? RULE_AUTO}
                  onChange={hRule => patch({hRule}, {hRule})}
                  options={[
                    {value: RULE_AUTO, label: <Trans message="Auto" />},
                    {value: RULE_EXACT, label: <Trans message="Exactly" />},
                    {value: RULE_LEAST, label: <Trans message="At least" />},
                  ]}
                />
                <MetricField label={<Trans message="Height" />} min={0} disabled={off || form.hRule === undefined || form.hRule === RULE_AUTO} value={form.h ?? null} onChange={h => patch({h}, {h})} />
                <SelectField
                  label={<Trans message="Horizontal position" />}
                  disabled={off}
                  value={horizontalSpecific ? -1 : form.xAlign}
                  onChange={next => {
                    if (next === -1) patch({xAlign: undefined}, {xAlign: null, x: form.x ?? 0});
                    else patch({xAlign: next}, {xAlign: next});
                  }}
                  options={[
                    {value: ALIGN_START, label: <Trans message="Left" />},
                    {value: ALIGN_CENTER, label: <Trans message="Center" />},
                    {value: ALIGN_END, label: <Trans message="Right" />},
                    {value: -1, label: <Trans message="Exactly" />},
                  ]}
                />
                <MetricField label={<Trans message="Position" />} disabled={off || !horizontalSpecific} value={form.x ?? null} onChange={x => patch({x}, {x, xAlign: null})} />
                <SelectField
                  label={<Trans message="Horizontal relative to" />}
                  disabled={off}
                  value={form.hAnchor ?? ANCHOR_MARGIN}
                  onChange={hAnchor => patch({hAnchor}, {hAnchor})}
                  options={[
                    {value: ANCHOR_MARGIN, label: <Trans message="Margin" />},
                    {value: ANCHOR_PAGE, label: <Trans message="Page" />},
                    {value: ANCHOR_TEXT, label: <Trans message="Column" />},
                  ]}
                />
                <SelectField
                  label={<Trans message="Vertical position" />}
                  disabled={off}
                  value={verticalSpecific ? -1 : form.yAlign}
                  onChange={next => {
                    if (next === -1) patch({yAlign: undefined}, {yAlign: null, y: form.y ?? 0});
                    else patch({yAlign: next}, {yAlign: next});
                  }}
                  options={[
                    {value: ALIGN_START, label: <Trans message="Top" />},
                    {value: ALIGN_CENTER, label: <Trans message="Center" />},
                    {value: ALIGN_END, label: <Trans message="Bottom" />},
                    {value: -1, label: <Trans message="Exactly" />},
                  ]}
                />
                <MetricField label={<Trans message="Position" />} disabled={off || !verticalSpecific} value={form.y ?? null} onChange={y => patch({y}, {y, yAlign: null})} />
                <SelectField
                  label={<Trans message="Vertical relative to" />}
                  disabled={off}
                  value={form.vAnchor ?? ANCHOR_MARGIN}
                  onChange={vAnchor => patch({vAnchor}, {vAnchor})}
                  options={[
                    {value: ANCHOR_MARGIN, label: <Trans message="Margin" />},
                    {value: ANCHOR_PAGE, label: <Trans message="Page" />},
                    {value: ANCHOR_TEXT, label: <Trans message="Paragraph" />},
                  ]}
                />
                <div className="flex items-end">
                  <CheckField
                    label={<Trans message="Move with text" />}
                    value={form.vAnchor === ANCHOR_TEXT}
                    disabled={off}
                    onChange={checked => {
                      const vAnchor = checked ? ANCHOR_TEXT : ANCHOR_MARGIN;
                      patch({vAnchor}, {vAnchor});
                    }}
                  />
                </div>
                <MetricField label={<Trans message="Distance from text" />} min={0} disabled={off} value={form.hSpace} onChange={hSpace => patch({hSpace}, {hSpace})} />
                <MetricField label={<Trans message="Distance from text (vertical)" />} min={0} disabled={off} value={form.vSpace} onChange={vSpace => patch({vSpace}, {vSpace})} />
              </div>
            </div>
            </TabPane>
          )}

          <TabPane active={tab === 'borders'}>
            <BorderEditor original={bordersFromPlain(form.borders)} draft={border} onDraft={setBorder} shade={{value: shadeHex, none: !!form.shade.none}} onShade={setShade} />
          </TabPane>

          <TabPane active={tab === 'margins'}>
            <div className="grid max-w-[320px] grid-cols-2 gap-x-16 gap-y-12">
              <MetricField label={<Trans message="Top" />} min={0} max={55.87} disabled={off} value={margins.top} onChange={value => setMargin('top', value)} />
              <MetricField label={<Trans message="Left" />} min={0} max={55.87} disabled={off} value={margins.left} onChange={value => setMargin('left', value)} />
              <MetricField label={<Trans message="Bottom" />} min={0} max={55.87} disabled={off} value={margins.bottom} onChange={value => setMargin('bottom', value)} />
              <MetricField label={<Trans message="Right" />} min={0} max={55.87} disabled={off} value={margins.right} onChange={value => setMargin('right', value)} />
            </div>
          </TabPane>
          </div>
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="text" onClick={() => close(false)}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" onClick={apply}>
          <Trans message="OK" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

export async function openDropCapDialog(engine: EngineHandle, isFrame = false) {
  const initial = await engine.client.host<FrameProps | null>('homeDropCapGet', isFrame);
  if (!initial) return;
  await openEngineDialog(engine, DropCapDialog, {initial, isFrame});
}
