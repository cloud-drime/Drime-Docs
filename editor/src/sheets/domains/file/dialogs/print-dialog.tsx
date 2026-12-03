import {ReactNode, useCallback, useEffect, useState} from 'react';
import {message, type MessageDescriptor, Trans, useTrans} from '../../../../i18n';
import {Button, Checkbox, Dialog, DialogBody, DialogFooter, DialogHeader, Option, type PrimitiveValue, SegmentedControl, Select, TextField, useDialogContext} from '../../../../ui';
import {type EngineHandle, useEngine, useEngineValue} from '../../../../engine/engine-context';
import {openEngineDialog} from '../../../../shell/engine-dialog';
import {NumberField} from '../../../../shell/number-field';
import {downloadFile, printFromEngine} from '../../../../shell/file/transfer';
import {HeaderFooterDialog} from './header-footer-dialog';

export type PrintMode = 'print' | 'PDF' | 'PDFA';

interface Margins {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

interface PageSetup {
  sheet: number;
  portrait: boolean;
  width: number;
  height: number;
  fitToWidth: number;
  fitToHeight: number;
  scale: number;
  gridLines: boolean;
  headings: boolean;
  horizontalCentered: boolean;
  verticalCentered: boolean;
  margins: Margins;
  titlesTop: string;
  titlesLeft: string;
  frozenTop: string;
  frozenLeft: string;
  canAddPrintArea: boolean;
  locked: boolean;
}

type Range = 'sheet' | 'workbook' | 'selection';
type Scaling = 'actual' | 'sheet' | 'columns' | 'rows' | 'custom';
type MarginPreset = 'normal' | 'narrow' | 'wide' | 'custom';

const PAPERS: {key: string; label: string; size: [number, number]}[] = [
  {key: 'letter', label: 'US Letter', size: [215.9, 279.4]},
  {key: 'legal', label: 'US Legal', size: [215.9, 355.6]},
  {key: 'a4', label: 'A4', size: [210, 297]},
  {key: 'a5', label: 'A5', size: [148, 210]},
  {key: 'b5', label: 'B5', size: [176, 250]},
  {key: 'env10', label: 'Envelope #10', size: [104.8, 241.3]},
  {key: 'envdl', label: 'Envelope DL', size: [110, 220]},
  {key: 'tabloid', label: 'Tabloid', size: [279.4, 431.8]},
  {key: 'a3', label: 'A3', size: [297, 420]},
  {key: 'tabloid-over', label: 'Tabloid Oversize', size: [296.9, 457.2]},
  {key: 'roc16k', label: 'ROC 16K', size: [196.8, 273]},
  {key: 'choukei3', label: 'Envelope Choukei 3', size: [120, 235]},
  {key: 'superb', label: 'Super B/A3', size: [305, 487]},
];

const MARGINS: Record<Exclude<MarginPreset, 'custom'>, {label: MessageDescriptor; value: Margins}> = {
  normal: {label: message('Normal'), value: {top: 19.1, bottom: 19.1, left: 17.8, right: 17.8}},
  narrow: {label: message('Narrow'), value: {top: 19.1, bottom: 19.1, left: 6.4, right: 6.4}},
  wide: {label: message('Wide'), value: {top: 25.4, bottom: 25.4, left: 25.4, right: 25.4}},
};

const MM_TOLERANCE = 0.6;

const nearlyEqual = (a: number, b: number) => Math.abs(a - b) < MM_TOLERANCE;

function paperOf(setup: PageSetup) {
  const [short, long] = [Math.min(setup.width, setup.height), Math.max(setup.width, setup.height)];
  return PAPERS.find(paper => nearlyEqual(paper.size[0], short) && nearlyEqual(paper.size[1], long))?.key ?? 'custom';
}

function scalingOf(setup: PageSetup): Scaling {
  if (setup.fitToWidth === 1 && setup.fitToHeight === 1) return 'sheet';
  if (setup.fitToWidth === 1 && !setup.fitToHeight) return 'columns';
  if (!setup.fitToWidth && setup.fitToHeight === 1) return 'rows';
  if (!setup.fitToWidth && !setup.fitToHeight && setup.scale === 100) return 'actual';
  return 'custom';
}

function marginsOf(margins: Margins): MarginPreset {
  const found = (Object.keys(MARGINS) as (keyof typeof MARGINS)[]).find(key => {
    const preset = MARGINS[key].value;
    return nearlyEqual(preset.top, margins.top) && nearlyEqual(preset.bottom, margins.bottom) && nearlyEqual(preset.left, margins.left) && nearlyEqual(preset.right, margins.right);
  });
  return found ?? 'custom';
}

function Section({title, children}: {title: ReactNode; children: ReactNode}) {
  return (
    <section className="flex flex-col gap-10">
      <h3 className="text-xs font-semibold uppercase text-muted">{title}</h3>
      {children}
    </section>
  );
}

const TITLES: Record<PrintMode, MessageDescriptor> = {
  print: message('Print'),
  PDF: message('Download as PDF'),
  PDFA: message('Download as PDF/A'),
};

function PrintDialog({mode}: {mode: PrintMode}) {
  const {close} = useDialogContext();
  const {trans} = useTrans();
  const engine = useEngine();
  const sheets = useEngineValue('cell:sheets', args => (args[0] as {sheets: {index: number; name: string}[]} | undefined) ?? {sheets: []}, {sheets: []});
  const [range, setRange] = useState<Range>('sheet');
  const [ignorePrintArea, setIgnorePrintArea] = useState(false);
  const [pages, setPages] = useState<'all' | 'some'>('all');
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(1);
  const [setup, setSetup] = useState<PageSetup | null>(null);
  const [customMargins, setCustomMargins] = useState(false);
  const [customScale, setCustomScale] = useState(false);
  const [titleError, setTitleError] = useState<'top' | 'left' | null>(null);

  const load = useCallback((sheet?: number) => void engine.client.host<PageSetup>('cellPageSetup', sheet ?? null).then(setSetup), [engine]);

  useEffect(() => load(), [load]);

  const update = (values: Partial<PageSetup>) => {
    if (!setup) return;
    void engine.client.host<PageSetup>('cellSetPageSetup', setup.sheet, values).then(setSetup);
  };

  const cancel = () => {
    void engine.client.host('cellDiscardPageSetup');
    close();
  };

  const checkTitles = async () => {
    if (!setup) return false;
    for (const [key, value] of [
      ['top', setup.titlesTop],
      ['left', setup.titlesLeft],
    ] as const) {
      if (value && (await engine.client.host<string>('cellValidateRange', 'PrintTitles', value, false)) !== 'No') {
        setTitleError(key);
        return false;
      }
    }
    return true;
  };

  const submit = async () => {
    if (!(await checkTitles())) return;
    const options = {
      range: range === 'sheet' ? 'active' : range,
      ignorePrintArea,
      from: pages === 'some' ? Math.min(from, to) : 0,
      to: pages === 'some' ? Math.max(from, to) : 0,
    };
    await engine.client.host('cellSavePageSetup');
    close();
    if (mode === 'print') await printFromEngine(engine, options);
    else await downloadFile(engine, {format: mode, print: options}, '.pdf');
  };

  const editHeaderFooter = async () => {
    if (!setup) return;
    await openEngineDialog(engine, HeaderFooterDialog, {sheet: setup.sheet});
  };

  if (!setup) {
    return (
      <Dialog size="w-[760px]">
        <DialogHeader>
          <Trans {...TITLES[mode]} />
        </DialogHeader>
        <DialogBody className="min-h-[560px]" />
      </Dialog>
    );
  }

  const paper = paperOf(setup);
  const scaling = customScale ? 'custom' : scalingOf(setup);
  const marginPreset = customMargins ? 'custom' : marginsOf(setup.margins);
  const disabled = setup.locked;

  const setPaper = (key: PrimitiveValue) => {
    const found = PAPERS.find(item => item.key === key);
    if (!found) return;
    const [w, h] = found.size;
    update(setup.portrait ? {width: w, height: h} : {width: h, height: w});
  };

  const setScaling = (value: PrimitiveValue) => {
    setCustomScale(value === 'custom');
    if (value === 'actual') update({fitToWidth: 0, fitToHeight: 0, scale: 100});
    if (value === 'sheet') update({fitToWidth: 1, fitToHeight: 1});
    if (value === 'columns') update({fitToWidth: 1, fitToHeight: 0});
    if (value === 'rows') update({fitToWidth: 0, fitToHeight: 1});
  };

  const setMarginPreset = (value: PrimitiveValue) => {
    setCustomMargins(value === 'custom');
    if (value !== 'custom') update({margins: MARGINS[value as keyof typeof MARGINS].value});
  };

  const margin = (key: keyof Margins, label: ReactNode) => (
    <NumberField
      label={label}
      value={setup.margins[key] / 10}
      decimals={2}
      step={0.1}
      min={0}
      max={55}
      suffix="cm"
      disabled={disabled}
      onChange={value => update({margins: {...setup.margins, [key]: Math.round(value * 100) / 10}})}
    />
  );

  return (
    <Dialog size="w-[760px]">
      <DialogHeader>
        <Trans {...TITLES[mode]} />
      </DialogHeader>
      <DialogBody className="docs-scrollbar h-[560px] overflow-y-auto">
        <div className="grid grid-cols-2 gap-x-28 gap-y-24">
          <Section title={<Trans message="What to print" />}>
            <Select aria-label={trans(message('What to print'))} selectedValue={range} onSelectionChange={next => setRange(next as Range)}>
              <Option value="sheet">
                <Trans message="Current sheet" />
              </Option>
              <Option value="workbook">
                <Trans message="Entire workbook" />
              </Option>
              <Option value="selection">
                <Trans message="Selected cells" />
              </Option>
            </Select>
            <Checkbox checked={ignorePrintArea} disabled={range === 'selection'} onChange={event => setIgnorePrintArea(event.target.checked)}>
              <Trans message="Ignore print area" />
            </Checkbox>
            <div className="flex items-end gap-8">
              <Select className="min-w-0 flex-auto" aria-label={trans(message('Pages'))} selectedValue={pages} onSelectionChange={next => setPages(next as 'all' | 'some')}>
                <Option value="all">
                  <Trans message="All pages" />
                </Option>
                <Option value="some">
                  <Trans message="Pages" />
                </Option>
              </Select>
              {pages === 'some' && (
                <>
                  <NumberField className="w-[86px]" ariaLabel={trans(message('From'))} value={from} min={1} max={9999} onChange={setFrom} />
                  <span className="pb-10 text-sm text-muted">–</span>
                  <NumberField className="w-[86px]" ariaLabel={trans(message('To'))} value={to} min={1} max={9999} onChange={setTo} />
                </>
              )}
            </div>
          </Section>

          <Section title={<Trans message="Page setup" />}>
            <Select
              label={<Trans message="Sheet" />}
              selectedValue={setup.sheet}
              onSelectionChange={next => load(Number(next))}
            >
              {sheets.sheets.map(sheet => (
                <Option key={sheet.index} value={sheet.index}>
                  {sheet.name}
                </Option>
              ))}
            </Select>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-10">
              <Select label={<Trans message="Paper size" />} disabled={disabled} selectedValue={paper} onSelectionChange={setPaper}>
                {[
                  ...PAPERS.map(item => (
                    <Option key={item.key} value={item.key} description={`${item.size[0] / 10} × ${item.size[1] / 10} cm`}>
                      {item.label}
                    </Option>
                  )),
                  ...(paper === 'custom'
                    ? [
                        <Option key="custom" value="custom">
                          {`${Math.round(setup.width) / 10} × ${Math.round(setup.height) / 10} cm`}
                        </Option>,
                      ]
                    : []),
                ]}
              </Select>
              <SegmentedControl
                aria-label={trans(message('Orientation'))}
                disabled={disabled}
                value={setup.portrait ? 'portrait' : 'landscape'}
                onChange={value => update({portrait: value === 'portrait', width: setup.height, height: setup.width})}
                options={[
                  {value: 'portrait', label: <Trans message="Portrait" />},
                  {value: 'landscape', label: <Trans message="Landscape" />},
                ]}
              />
            </div>
          </Section>

          <Section title={<Trans message="Scaling" />}>
            <Select aria-label={trans(message('Scaling'))} disabled={disabled} selectedValue={scaling} onSelectionChange={setScaling}>
              <Option value="actual">
                <Trans message="Actual size" />
              </Option>
              <Option value="sheet">
                <Trans message="Fit sheet on one page" />
              </Option>
              <Option value="columns">
                <Trans message="Fit all columns on one page" />
              </Option>
              <Option value="rows">
                <Trans message="Fit all rows on one page" />
              </Option>
              <Option value="custom">
                <Trans message="Custom scaling" />
              </Option>
            </Select>
            {scaling === 'custom' && (
              <div className="grid grid-cols-3 gap-8">
                <NumberField label={<Trans message="Scale" />} value={setup.scale} min={10} max={400} suffix="%" disabled={disabled || !!setup.fitToWidth || !!setup.fitToHeight} onChange={value => update({scale: value})} />
                <NumberField label={<Trans message="Pages wide" />} value={setup.fitToWidth} min={0} max={32767} disabled={disabled} onChange={value => update({fitToWidth: value})} />
                <NumberField label={<Trans message="Pages tall" />} value={setup.fitToHeight} min={0} max={32767} disabled={disabled} onChange={value => update({fitToHeight: value})} />
              </div>
            )}
          </Section>

          <Section title={<Trans message="Margins" />}>
            <Select aria-label={trans(message('Margins'))} disabled={disabled} selectedValue={marginPreset} onSelectionChange={setMarginPreset}>
              {[
                ...(Object.keys(MARGINS) as (keyof typeof MARGINS)[]).map(key => (
                  <Option key={key} value={key}>
                    <Trans {...MARGINS[key].label} />
                  </Option>
                )),
                <Option key="custom" value="custom">
                  <Trans message="Custom margins" />
                </Option>,
              ]}
            </Select>
            {marginPreset === 'custom' && (
              <div className="grid grid-cols-4 gap-8">
                {margin('top', <Trans message="Top" />)}
                {margin('bottom', <Trans message="Bottom" />)}
                {margin('left', <Trans message="Left" />)}
                {margin('right', <Trans message="Right" />)}
              </div>
            )}
            <div className="flex flex-wrap gap-x-16 gap-y-8">
              <Checkbox checked={setup.horizontalCentered} disabled={disabled} onChange={event => update({horizontalCentered: event.target.checked})}>
                <Trans message="Center horizontally" />
              </Checkbox>
              <Checkbox checked={setup.verticalCentered} disabled={disabled} onChange={event => update({verticalCentered: event.target.checked})}>
                <Trans message="Center vertically" />
              </Checkbox>
            </div>
          </Section>

          <Section title={<Trans message="Repeat on every page" />}>
            <div className="grid grid-cols-2 gap-8">
              <TextField
                label={<Trans message="Rows at top" />}
                placeholder="$1:$1"
                value={setup.titlesTop}
                disabled={disabled}
                invalid={titleError === 'top'}
                errorMessage={titleError === 'top' ? <Trans message="The range is not valid." /> : undefined}
                onChange={event => {
                  setTitleError(null);
                  setSetup({...setup, titlesTop: event.target.value});
                }}
                onBlur={() => update({titlesTop: setup.titlesTop})}
              />
              <TextField
                label={<Trans message="Columns at left" />}
                placeholder="$A:$A"
                value={setup.titlesLeft}
                disabled={disabled}
                invalid={titleError === 'left'}
                errorMessage={titleError === 'left' ? <Trans message="The range is not valid." /> : undefined}
                onChange={event => {
                  setTitleError(null);
                  setSetup({...setup, titlesLeft: event.target.value});
                }}
                onBlur={() => update({titlesLeft: setup.titlesLeft})}
              />
            </div>
            {(setup.frozenTop || setup.frozenLeft) && (
              <Button variant="text" size="xs" className="self-start" disabled={disabled} onClick={() => update({titlesTop: setup.frozenTop, titlesLeft: setup.frozenLeft})}>
                <Trans message="Use frozen rows and columns" />
              </Button>
            )}
          </Section>

          <Section title={<Trans message="Show" />}>
            <div className="flex flex-wrap gap-x-16 gap-y-8">
              <Checkbox checked={setup.gridLines} disabled={disabled} onChange={event => update({gridLines: event.target.checked})}>
                <Trans message="Gridlines" />
              </Checkbox>
              <Checkbox checked={setup.headings} disabled={disabled} onChange={event => update({headings: event.target.checked})}>
                <Trans message="Row and column headings" />
              </Checkbox>
            </div>
            <div className="flex flex-wrap gap-8">
              <Button variant="outline" size="xs" disabled={disabled} onClick={() => void editHeaderFooter()}>
                <Trans message="Header and footer…" />
              </Button>
            </div>
          </Section>

          <Section title={<Trans message="Print area of the current sheet" />}>
            <div className="flex flex-wrap gap-8">
              <Button variant="outline" size="xs" disabled={disabled} onClick={() => void engine.client.host('cellPrintArea', 'set').then(() => load(setup.sheet))}>
                <Trans message="Set to selection" />
              </Button>
              {setup.canAddPrintArea && (
                <Button variant="outline" size="xs" disabled={disabled} onClick={() => void engine.client.host('cellPrintArea', 'add').then(() => load(setup.sheet))}>
                  <Trans message="Add selection" />
                </Button>
              )}
              <Button variant="outline" size="xs" disabled={disabled} onClick={() => void engine.client.host('cellPrintArea', 'clear').then(() => load(setup.sheet))}>
                <Trans message="Clear" />
              </Button>
            </div>
          </Section>
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={cancel}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" onClick={() => void submit()}>
          {mode === 'print' ? <Trans message="Print" /> : <Trans message="Download" />}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

export function openPrintDialog(engine: EngineHandle, mode: PrintMode) {
  return openEngineDialog(engine, PrintDialog, {mode});
}
