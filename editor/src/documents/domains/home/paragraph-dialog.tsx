import React, {useEffect, useMemo, useState} from 'react';
import clsx from 'clsx';
import {message, Trans, useTrans} from '../../../i18n';
import {Button, Dialog, DialogBody, DialogFooter, DialogHeader, PillTabs, SegmentedControl, useDialogContext} from '../../../ui';
import {EngineHandle, useEngine} from '../../../engine/engine-context';
import {openEngineDialog, TabPane} from '../../../shell/engine-dialog';
import {CheckField, Fieldset, MetricField, NumberField, SelectField} from './dialog-fields';
import {BorderDraft, BorderEditor, Borders, bordersFromPlain} from './border-editor';
import {ColorSpec} from './color-controls';
import {requestPreview} from './home-state';

const LINE_LEAST = 0;
const LINE_AUTO = 1;
const LINE_EXACT = 2;

const SPECIAL_NONE = 0;
const SPECIAL_FIRST = 1;
const SPECIAL_HANGING = 2;

const ALIGN_LEFT = 1;
const ALIGN_CENTER = 2;
const ALIGN_RIGHT = 0;
const ALIGN_JUSTIFY = 3;

const TAB_LEFT = 8;
const TAB_CENTER = 1;
const TAB_RIGHT = 7;
const LEADER_NONE = 4;
const LEADER_DOT = 0;
const LEADER_HYPHEN = 2;
const LEADER_MIDDLE = 3;
const LEADER_UNDERSCORE = 5;

interface Tab {
  pos: number;
  align: number;
  leader: number;
}

interface ParagraphProps {
  ind: {left: number | null; right: number | null; firstLine: number | null} | null;
  spacing: {line: number | null; lineRule: number | null; before: number | null; after: number | null} | null;
  contextualSpacing?: boolean | null;
  jc?: number | null;
  rtl?: boolean;
  keepLines?: boolean | null;
  keepNext?: boolean | null;
  pageBreakBefore?: boolean | null;
  widowControl?: boolean | null;
  suppressLineNumbers?: boolean | null;
  outlineLvl?: number | null;
  outlineLvlStyle: boolean;
  ligatures?: number | null;
  borders: Borders | null;
  shade: {color?: {color: string} | string | null; none?: boolean};
  strikeout?: boolean | null;
  dStrikeout?: boolean | null;
  subscript?: boolean | null;
  superscript?: boolean | null;
  smallCaps?: boolean | null;
  allCaps?: boolean | null;
  textSpacing?: number | null;
  position?: number | null;
  defaultTab?: number | null;
  tabs: Tab[];
  hideTextOnly: boolean;
}

type Change = Record<string, any>;

const TAB_KEYS = ['indents', 'breaks', 'borders', 'font', 'tabs', 'margins'] as const;
type TabKey = (typeof TAB_KEYS)[number];

function ParagraphDialog({initial, startTab}: {initial: ParagraphProps; startTab?: TabKey}) {
  const {close} = useDialogContext();
  const engine = useEngine();
  const {trans} = useTrans();
  const [form, setForm] = useState<ParagraphProps>(initial);
  const [change, setChange] = useState<Change>({});
  const [tab, setTab] = useState<TabKey>(startTab ?? 'indents');
  const [preview, setPreview] = useState<string | null>(null);

  const first = form.ind?.firstLine ?? null;
  const hanging = first !== null && first < 0;
  const leftShown = hanging && form.ind?.left != null ? form.ind.left + first! : form.ind?.left ?? null;
  const [special, setSpecial] = useState(first === 0 || first === null ? SPECIAL_NONE : first > 0 ? SPECIAL_FIRST : SPECIAL_HANGING);

  const patch = (next: Partial<ParagraphProps>, sent: Change = next) => {
    setForm(current => ({...current, ...next}));
    setChange(current => ({...current, ...sent}));
  };

  const setInd = (values: Partial<NonNullable<ParagraphProps['ind']>>) => {
    setForm(current => ({...current, ind: {...(current.ind ?? {left: null, right: null, firstLine: null}), ...values}}));
    setChange(current => ({...current, ind: {...(current.ind ?? {}), ...values}}));
  };

  const setSpacing = (values: Partial<NonNullable<ParagraphProps['spacing']>>) => {
    setForm(current => ({...current, spacing: {...(current.spacing ?? {line: null, lineRule: null, before: null, after: null}), ...values}}));
    setChange(current => ({...current, spacing: {...(current.spacing ?? {}), ...values}}));
  };

  const setExclusive = (key: keyof ParagraphProps, other: keyof ParagraphProps, value: boolean) => {
    patch({[key]: value, ...(value ? {[other]: false} : {})} as Partial<ParagraphProps>);
  };

  const fontFlags = useMemo(
    () => ({
      strikeout: form.strikeout,
      dStrikeout: form.dStrikeout,
      subscript: form.subscript,
      superscript: form.superscript,
      smallCaps: form.smallCaps,
      allCaps: form.allCaps,
      textSpacing: form.textSpacing,
      position: form.position,
    }),
    [form.strikeout, form.dStrikeout, form.subscript, form.superscript, form.smallCaps, form.allCaps, form.textSpacing, form.position],
  );

  useEffect(() => {
    if (tab !== 'font') return;
    let cancelled = false;
    void requestPreview(engine, 'homeParagraphPreview', fontFlags).then(images => {
      if (!cancelled) setPreview(images[0] ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, [engine, tab, fontFlags]);

  const rule = form.spacing?.lineRule ?? LINE_AUTO;
  const line = form.spacing?.line ?? null;

  const onRule = (next: number) => {
    if (next === rule) return;
    const auto = next === LINE_AUTO;
    let value = line;
    if (auto && rule !== LINE_AUTO) value = 1;
    else if (!auto && rule === LINE_AUTO) value = 5;
    setSpacing({lineRule: next, line: value});
  };

  const onSpecial = (next: number) => {
    setSpecial(next);
    if (next === SPECIAL_NONE) setInd({firstLine: 0});
    else {
      const amount = Math.abs(first ?? 0) || 12.7;
      setInd({firstLine: next === SPECIAL_FIRST ? amount : -amount});
    }
  };

  const [borderDraft, setBorderDraft] = useState<BorderDraft>({borders: {}, sizePt: 1, color: 'auto'});

  const onDraftBorders = (next: BorderDraft) => {
    setBorderDraft(next);
    if (Object.keys(next.borders).length) setChange(current => ({...current, borders: next.borders}));
  };

  const shadeColor = form.shade.color;
  const shadeHex = shadeColor && typeof shadeColor === 'object' ? shadeColor.color : (shadeColor as string | null) ?? null;

  const setShade = (next: ColorSpec | 'transparent') => {
    if (next === 'transparent') patch({shade: {color: null, none: true}}, {shade: 'transparent'});
    else patch({shade: {color: next, none: false}}, {shade: next});
  };

  const [margins, setMargins] = useState(() => ({
    left: initial.borders?.left?.space ?? 0,
    top: initial.borders?.top?.space ?? 0,
    right: initial.borders?.right?.space ?? 0,
    bottom: initial.borders?.bottom?.space ?? 0,
  }));

  const setMargin = (side: keyof typeof margins, value: number) => {
    setMargins(current => ({...current, [side]: value}));
    setChange(current => ({...current, margins: {...(current.margins ?? {}), [side]: value}}));
  };

  const [tabDraft, setTabDraft] = useState<Tab>({pos: initial.tabs[0]?.pos ?? 12.5, align: TAB_LEFT, leader: LEADER_NONE});
  const [selectedTab, setSelectedTab] = useState<number | null>(null);

  const setTabs = (tabs: Tab[]) => {
    const sorted = [...tabs].sort((a, b) => a.pos - b.pos);
    patch({tabs: sorted}, {tabs: sorted});
  };

  const specifyTab = () => {
    const pos = parseFloat(tabDraft.pos.toFixed(1));
    const existing = form.tabs.findIndex(item => Math.abs(item.pos - pos) < 0.01);
    const next = existing >= 0 ? form.tabs.map((item, index) => (index === existing ? {pos, align: tabDraft.align, leader: tabDraft.leader} : item)) : [...form.tabs, {pos, align: tabDraft.align, leader: tabDraft.leader}];
    setTabs(next);
  };

  const removeTab = () => {
    if (selectedTab === null) return;
    const next = form.tabs.filter((_, index) => index !== selectedTab);
    setTabs(next);
    setSelectedTab(next.length ? Math.min(selectedTab, next.length - 1) : null);
  };

  const alignLabels: Record<number, React.ReactNode> = {
    [TAB_LEFT]: <Trans message="Left" />,
    [TAB_CENTER]: <Trans message="Center" />,
    [TAB_RIGHT]: <Trans message="Right" />,
  };
  const leaderLabels: Record<number, React.ReactNode> = {
    [LEADER_NONE]: <Trans message="None" />,
    [LEADER_DOT]: '....................',
    [LEADER_HYPHEN]: '-----------------',
    [LEADER_MIDDLE]: '·················',
    [LEADER_UNDERSCORE]: '__________',
  };

  const hide = form.hideTextOnly;

  const tabs = [
    {key: 'indents', label: trans(message('Indents & spacing'))},
    ...(hide ? [] : [{key: 'breaks', label: trans(message('Line and page breaks'))}]),
    ...(hide ? [] : [{key: 'borders', label: trans(message('Borders & fill'))}]),
    {key: 'font', label: trans(message('Font'))},
    {key: 'tabs', label: trans(message('Tab'))},
    ...(hide ? [] : [{key: 'margins', label: trans(message('Margins'))}]),
  ] as {key: TabKey; label: string}[];

  const apply = () => {
    void engine.client.host('homeParagraphApply', change, initial);
    close(true);
  };

  const rtl = form.rtl === true;

  return (
    <Dialog size="w-[720px]" className="max-w-[94vw]">
      <DialogHeader>
        <Trans message="Paragraph settings" />
      </DialogHeader>
      <DialogBody>
        <div className="flex flex-col gap-20">
          <PillTabs items={tabs} value={tab} onChange={value => setTab(value as TabKey)} size="sm" />

          <div className="grid">
          <TabPane active={tab === 'indents'}>
            <div className="flex flex-col gap-20">
              {!hide && (
                <Fieldset title={<Trans message="Text direction" />}>
                  <SegmentedControl
                    size="sm"
                    aria-label={trans(message('Text direction'))}
                    value={rtl ? 'rtl' : 'ltr'}
                    onChange={next => patch({rtl: next === 'rtl'}, {rtl: next === 'rtl'})}
                    options={[
                      {value: 'ltr', label: <Trans message="Left-to-right" />},
                      {value: 'rtl', label: <Trans message="Right-to-left" />},
                    ]}
                  />
                </Fieldset>
              )}
              <div className="grid grid-cols-2 gap-x-16 gap-y-12">
                <SelectField
                  label={<Trans message="Alignment" />}
                  value={form.jc ?? undefined}
                  onChange={jc => patch({jc}, {jc})}
                  options={[
                    {value: ALIGN_LEFT, label: <Trans message="Left" />},
                    {value: ALIGN_CENTER, label: <Trans message="Center" />},
                    {value: ALIGN_RIGHT, label: <Trans message="Right" />},
                    {value: ALIGN_JUSTIFY, label: <Trans message="Justified" />},
                  ]}
                />
                <SelectField
                  label={<Trans message="Outline level" />}
                  value={form.outlineLvl ?? -1}
                  disabled={form.outlineLvlStyle}
                  onChange={outlineLvl => patch({outlineLvl}, {outlineLvl})}
                  options={[{value: -1, label: <Trans message="Basic text" />}, ...Array.from({length: 9}, (_, level) => ({value: level, label: <Trans message="Level :number" values={{number: level + 1}} />}))]}
                />
              </div>
              <Fieldset title={<Trans message="Indents" />}>
                <div className="grid grid-cols-3 gap-x-16 gap-y-12 max-md:grid-cols-2">
                  <MetricField label={rtl ? <Trans message="Before" /> : <Trans message="Left" />} value={leftShown} onChange={left => setInd({left})} />
                  <MetricField label={rtl ? <Trans message="After" /> : <Trans message="Right" />} value={form.ind?.right ?? null} onChange={right => setInd({right})} />
                  <div className="grid grid-cols-2 gap-8 max-md:col-span-2 max-md:gap-x-16">
                    <SelectField
                      label={<Trans message="Special" />}
                      value={special}
                      onChange={onSpecial}
                      options={[
                        {value: SPECIAL_NONE, label: <Trans message="(none)" />},
                        {value: SPECIAL_FIRST, label: <Trans message="First line" />},
                        {value: SPECIAL_HANGING, label: <Trans message="Hanging" />},
                      ]}
                    />
                    <MetricField
                      label={<Trans message="By" />}
                      min={0}
                      value={first === null ? null : Math.abs(first)}
                      onChange={value => {
                        if (value === 0 && special === SPECIAL_HANGING) {
                          setSpecial(SPECIAL_NONE);
                          setInd({firstLine: 0});
                          return;
                        }
                        if (special === SPECIAL_NONE && value > 0) {
                          setSpecial(SPECIAL_FIRST);
                          setInd({firstLine: value});
                          return;
                        }
                        setInd({firstLine: special === SPECIAL_HANGING ? -value : value});
                      }}
                    />
                  </div>
                </div>
              </Fieldset>
              <Fieldset title={<Trans message="Spacing" />}>
                <div className="grid grid-cols-3 gap-x-16 gap-y-12 max-md:grid-cols-2">
                  <MetricField label={<Trans message="Before" />} min={0} max={55.88} allowAuto value={form.spacing?.before ?? null} onChange={before => setSpacing({before})} />
                  <MetricField label={<Trans message="After" />} min={0} max={55.88} allowAuto value={form.spacing?.after ?? null} onChange={after => setSpacing({after})} />
                  <div className="grid grid-cols-2 gap-8 max-md:col-span-2 max-md:gap-x-16">
                    <SelectField
                      label={<Trans message="Line spacing" />}
                      value={rule}
                      onChange={onRule}
                      options={[
                        {value: LINE_LEAST, label: <Trans message="At least" />},
                        {value: LINE_AUTO, label: <Trans message="Multiple" />},
                        {value: LINE_EXACT, label: <Trans message="Exactly" />},
                      ]}
                    />
                    {rule === LINE_AUTO ? (
                      <NumberField label={<Trans message="Value" />} step={0.01} min={0.5} max={132} value={line} onChange={value => setSpacing({line: value})} />
                    ) : (
                      <MetricField label={<Trans message="Value" />} step={0.01} min={0.03} max={55.87} value={line} onChange={value => setSpacing({line: value})} />
                    )}
                  </div>
                </div>
                <CheckField
                  label={<Trans message="Don't add space between paragraphs of the same style" />}
                  value={form.contextualSpacing ?? null}
                  onChange={contextualSpacing => patch({contextualSpacing}, {contextualSpacing})}
                />
              </Fieldset>
            </div>
          </TabPane>

          {!hide && (
            <TabPane active={tab === 'breaks'}>
            <div className="flex flex-col gap-12">
              <CheckField label={<Trans message="Keep lines together" />} value={form.keepLines ?? null} onChange={keepLines => patch({keepLines}, {keepLines})} />
              <CheckField label={<Trans message="Page break before" />} value={form.pageBreakBefore ?? null} onChange={pageBreakBefore => patch({pageBreakBefore}, {pageBreakBefore})} />
              <CheckField label={<Trans message="Orphan control" />} value={form.widowControl ?? null} onChange={widowControl => patch({widowControl}, {widowControl})} />
              <CheckField label={<Trans message="Keep with next" />} value={form.keepNext ?? null} onChange={keepNext => patch({keepNext}, {keepNext})} />
              <CheckField label={<Trans message="Suppress line numbers" />} value={form.suppressLineNumbers ?? null} onChange={suppressLineNumbers => patch({suppressLineNumbers}, {suppressLineNumbers})} />
            </div>
            </TabPane>
          )}

          {!hide && (
            <TabPane active={tab === 'borders'}>
            <BorderEditor original={bordersFromPlain(form.borders)} draft={borderDraft} onDraft={onDraftBorders} shade={{value: shadeHex, none: !!form.shade.none}} onShade={setShade} />
            </TabPane>
          )}

          <TabPane active={tab === 'font'}>
            <div className="flex flex-col gap-16">
              {!hide && (
                <Fieldset title={<Trans message="Effects" />}>
                  <div className="grid grid-cols-2 gap-x-16 gap-y-10">
                    <CheckField label={<Trans message="Strikethrough" />} value={form.strikeout ?? null} onChange={value => setExclusive('strikeout', 'dStrikeout', value)} />
                    <CheckField label={<Trans message="Superscript" />} value={form.superscript ?? null} onChange={value => setExclusive('superscript', 'subscript', value)} />
                    <CheckField label={<Trans message="Double strikethrough" />} value={form.dStrikeout ?? null} onChange={value => setExclusive('dStrikeout', 'strikeout', value)} />
                    <CheckField label={<Trans message="Subscript" />} value={form.subscript ?? null} onChange={value => setExclusive('subscript', 'superscript', value)} />
                    <CheckField label={<Trans message="Small caps" />} value={form.smallCaps ?? null} onChange={value => setExclusive('smallCaps', 'allCaps', value)} />
                    <CheckField label={<Trans message="All caps" />} value={form.allCaps ?? null} onChange={value => setExclusive('allCaps', 'smallCaps', value)} />
                  </div>
                </Fieldset>
              )}
              <div className="grid grid-cols-2 gap-x-16 gap-y-12">
                <MetricField label={<Trans message="Character spacing" />} min={-5.48} max={5.48} step={0.01} value={form.textSpacing ?? null} onChange={textSpacing => patch({textSpacing}, {textSpacing})} />
                <MetricField label={<Trans message="Position" />} min={-5.48} max={5.48} step={0.01} value={form.position ?? null} onChange={position => patch({position}, {position})} />
              </div>
              {!hide && (
                <SelectField
                  label={<Trans message="Ligatures" />}
                  value={form.ligatures ?? undefined}
                  onChange={ligatures => patch({ligatures}, {ligatures})}
                  options={[
                    {value: 0, label: <Trans message="None" />},
                    {value: 1, label: <Trans message="Standard only" />},
                    {value: 2, label: <Trans message="Contextual" />},
                    {value: 4, label: <Trans message="Historical" />},
                    {value: 8, label: <Trans message="Discretionary" />},
                    {value: 3, label: <Trans message="Standard and contextual" />},
                    {value: 5, label: <Trans message="Standard and historical" />},
                    {value: 6, label: <Trans message="Contextual and historical" />},
                    {value: 9, label: <Trans message="Standard and discretionary" />},
                    {value: 10, label: <Trans message="Contextual and discretionary" />},
                    {value: 12, label: <Trans message="Historical and discretionary" />},
                    {value: 7, label: <Trans message="Standard, contextual and historical" />},
                    {value: 11, label: <Trans message="Standard, contextual and discretionary" />},
                    {value: 13, label: <Trans message="Standard, historical and discretionary" />},
                    {value: 14, label: <Trans message="Contextual, historical and discretionary" />},
                    {value: 15, label: <Trans message="All" />},
                  ]}
                />
              )}
              <div className="flex h-[84px] items-center justify-center overflow-hidden rounded-lg bg-white">{preview && <img src={preview} alt="" className="h-full" draggable={false} />}</div>
            </div>
          </TabPane>

          <TabPane active={tab === 'tabs'}>
            <div className="flex flex-col gap-16">
              <div className="grid grid-cols-2 gap-x-16 gap-y-12">
                <MetricField label={<Trans message="Default tab" />} min={0} value={form.defaultTab ?? null} onChange={defaultTab => patch({defaultTab}, {defaultTab: parseFloat(defaultTab.toFixed(1))})} />
              </div>
              <div className="grid grid-cols-3 gap-x-16 gap-y-12 max-md:grid-cols-2">
                <MetricField label={<Trans message="Tab position" />} min={0} value={tabDraft.pos} onChange={pos => setTabDraft(current => ({...current, pos}))} />
                <SelectField
                  label={<Trans message="Alignment" />}
                  value={tabDraft.align}
                  onChange={align => setTabDraft(current => ({...current, align}))}
                  options={[TAB_LEFT, TAB_CENTER, TAB_RIGHT].map(value => ({value, label: alignLabels[value]}))}
                />
                {!hide && (
                  <SelectField
                    label={<Trans message="Leader" />}
                    value={tabDraft.leader}
                    onChange={leader => setTabDraft(current => ({...current, leader}))}
                    options={[LEADER_NONE, LEADER_DOT, LEADER_HYPHEN, LEADER_MIDDLE, LEADER_UNDERSCORE].map(value => ({value, label: leaderLabels[value]}))}
                  />
                )}
              </div>
              <div className="flex items-center gap-8">
                <Button variant="flat" color="chip" onClick={specifyTab}>
                  <Trans message="Specify" />
                </Button>
                <Button variant="text" disabled={selectedTab === null} onClick={removeTab}>
                  <Trans message="Remove" />
                </Button>
                <Button
                  variant="text"
                  disabled={!form.tabs.length}
                  onClick={() => {
                    setTabs([]);
                    setSelectedTab(null);
                  }}
                >
                  <Trans message="Remove all" />
                </Button>
              </div>
              <div role="listbox" className="docs-scrollbar h-[120px] overflow-y-auto rounded-lg bg-alt p-5">
                {!form.tabs.length && (
                  <p className="p-8 text-sm text-muted">
                    <Trans message="The specified tabs will appear in this field" />
                  </p>
                )}
                {form.tabs.map((item, index) => (
                  <button
                    key={index}
                    type="button"
                    role="option"
                    aria-selected={selectedTab === index}
                    className={clsx('grid w-full grid-cols-3 gap-8 rounded-md px-8 py-4 text-left text-sm outline-none', selectedTab === index ? 'bg-selected' : 'hover:bg-hover')}
                    onClick={() => {
                      setSelectedTab(index);
                      setTabDraft(item);
                    }}
                  >
                    <span>{(item.pos / 10).toFixed(2)} cm</span>
                    <span>{alignLabels[item.align]}</span>
                    <span className="truncate">{leaderLabels[item.leader]}</span>
                  </button>
                ))}
              </div>
            </div>
          </TabPane>

          {!hide && (
            <TabPane active={tab === 'margins'}>
            <div className="grid max-w-[320px] grid-cols-2 gap-x-16 gap-y-12">
              <MetricField label={<Trans message="Top" />} min={0} max={55.87} value={margins.top} onChange={value => setMargin('top', value)} />
              <MetricField label={<Trans message="Left" />} min={0} max={55.87} value={margins.left} onChange={value => setMargin('left', value)} />
              <MetricField label={<Trans message="Bottom" />} min={0} max={55.87} value={margins.bottom} onChange={value => setMargin('bottom', value)} />
              <MetricField label={<Trans message="Right" />} min={0} max={55.87} value={margins.right} onChange={value => setMargin('right', value)} />
            </div>
            </TabPane>
          )}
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

export async function openParagraphDialog(engine: EngineHandle, startTab?: TabKey) {
  const initial = await engine.client.host<ParagraphProps | null>('homeParagraphGet');
  if (!initial) return;
  await openEngineDialog(engine, ParagraphDialog, {initial, startTab});
}
