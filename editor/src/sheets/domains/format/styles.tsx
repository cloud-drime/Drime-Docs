import {useEffect, useMemo, useState} from 'react';
import clsx from 'clsx';
import {message, type MessageDescriptor, Trans, useTrans} from '../../../i18n';
import {Button, Checkbox, Dialog, DialogBody, DialogFooter, DialogHeader, TextField, Tooltip, useDialogContext} from '../../../ui';
import {useEngine, useEngineValue, type EngineHandle} from '../../../engine/engine-context';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {PanelFrame, PanelSection} from '../../../shell/panels/panel-frame';
import {AlternatingColorsIcon} from './icons';
import {type TableState, useCanFormatCells, useCellFormat} from './state';

interface TableStyle {
  name: string;
  label: string;
  custom: boolean;
  image: string;
}

interface TableStyles {
  current: string | null;
  table: TableState | null;
  styles: TableStyle[];
}

const GROUPS: {id: string; label: MessageDescriptor}[] = [
  {id: 'custom', label: message('Custom')},
  {id: 'light', label: message('Light')},
  {id: 'medium', label: message('Medium')},
  {id: 'dark', label: message('Dark')},
];

function groupOf(style: TableStyle) {
  if (style.custom) return 'custom';
  const match = /(Light|Medium|Dark)/i.exec(style.name);
  return match ? match[1].toLowerCase() : 'light';
}

function rankOf(style: TableStyle) {
  return Number(/(\d+)$/.exec(style.name)?.[1] ?? 0);
}

const RANGE_ERRORS: Record<string, MessageDescriptor> = {
  range: message('Enter a valid range, for example A1:D10.'),
  'filter-range': message('The range cannot be used for a table.'),
  'table-range': message('The range must keep the header row in place.'),
  'other-tables': message('The range overlaps another table.'),
  'array-formula': message('The range splits an array formula.'),
};

function TableRangeDialog({range: initialRange, header: initialHeader}: {range: string; header: boolean}) {
  const {close} = useDialogContext();
  const engine = useEngine();
  const [range, setRange] = useState(initialRange);
  const [header, setHeader] = useState(initialHeader);
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    const problem = await engine.client.host<string | null>('cellCheckTableRange', range);
    if (problem) setError(problem);
    else close({range, header});
  };
  return (
    <Dialog size="sm">
      <DialogHeader>
        <Trans message="Format as table" />
      </DialogHeader>
      <DialogBody>
        <div className="flex flex-col gap-14">
          <TextField
            label={<Trans message="Data range" />}
            value={range}
            invalid={!!error}
            errorMessage={error ? <Trans {...(RANGE_ERRORS[error] ?? RANGE_ERRORS.range)} /> : undefined}
            onKeyDown={event => event.stopPropagation()}
            onChange={event => {
              setRange(event.target.value);
              setError(null);
            }}
          />
          <Checkbox checked={header} onChange={event => setHeader(event.target.checked)}>
            <Trans message="The first row is a header" />
          </Checkbox>
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" disabled={!range.trim()} onClick={() => void submit()}>
          <Trans message="Create table" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

async function applyTableStyle(engine: EngineHandle, name: string) {
  const state = await engine.client.host<{table: TableState | null}>('cellTableStyles');
  if (state?.table) {
    await engine.client.host('cellFormatAsTable', name);
    return;
  }
  const defaults = await engine.client.host<{range: string; header: boolean}>('cellTableRange');
  const result = await openEngineDialog<{range: string; header: boolean}, {range: string; header: boolean}>(engine, TableRangeDialog, defaults ?? {range: '', header: true});
  if (result) await engine.client.host('cellFormatAsTable', name, result.range, result.header);
}

function useTableStyles() {
  const engine = useEngine();
  const style = useCellFormat(format => format.table?.style ?? null, null);
  const themeTick = useEngineValue('asc_onSendThemeColors', args => args.length, 0);
  const [data, setData] = useState<TableStyles | null>(null);
  useEffect(() => {
    let live = true;
    void engine.client.host<TableStyles>('cellTableStyles').then(result => live && setData(result));
    return () => {
      live = false;
    };
  }, [engine, style, themeTick]);
  return data;
}

const OPTIONS: {key: keyof TableState; option: string; label: MessageDescriptor}[] = [
  {key: 'header', option: 'rowHeader', label: message('Header row')},
  {key: 'total', option: 'rowTotal', label: message('Total row')},
  {key: 'bandRows', option: 'rowBanded', label: message('Banded rows')},
  {key: 'firstColumn', option: 'columnFirst', label: message('First column')},
  {key: 'lastColumn', option: 'columnLast', label: message('Last column')},
  {key: 'bandColumns', option: 'columnBanded', label: message('Banded columns')},
  {key: 'filterButton', option: 'filterButton', label: message('Filter button')},
];

export function TableStylePanel() {
  const engine = useEngine();
  const {trans} = useTrans();
  const data = useTableStyles();
  const table = useCellFormat(format => format.table, null);
  const enabled = useCanFormatCells();
  const groups = useMemo(() => {
    const styles = data?.styles ?? [];
    return GROUPS.map(group => ({
      ...group,
      styles: styles.filter(style => groupOf(style) === group.id).sort((a, b) => rankOf(a) - rankOf(b)),
    })).filter(group => group.styles.length);
  }, [data]);

  return (
    <PanelFrame title={<Trans message="Alternating colors" />} icon={<AlternatingColorsIcon size="sm" />} sections>
      {table && (
        <PanelSection title={<Trans message="Table options" />}>
          <div className="grid grid-cols-2 gap-x-12 gap-y-10">
            {OPTIONS.map(item => (
              <Checkbox key={item.option} checked={!!table[item.key]} disabled={!enabled} onChange={event => void engine.client.host('cellTableOption', item.option, event.target.checked)}>
                <Trans {...item.label} />
              </Checkbox>
            ))}
          </div>
          <Button variant="outline" disabled={!enabled} onClick={() => void engine.client.host('cellTableToRange')}>
            <Trans message="Convert to range" />
          </Button>
        </PanelSection>
      )}
      {groups.map(group => (
        <PanelSection key={group.id} title={<Trans {...group.label} />}>
          <div className="grid grid-cols-4 gap-6" data-table-styles={group.id}>
            {group.styles.map(style => (
              <Tooltip key={style.name} label={style.label} placement="bottom">
                <button
                  type="button"
                  aria-label={style.label || trans(message('Table style'))}
                  aria-pressed={style.name === data?.current}
                  disabled={!enabled}
                  data-table-style={style.name}
                  className={clsx('docs-press flex items-center justify-center rounded-[10px] p-4 outline-none disabled:opacity-40', style.name === data?.current ? 'bg-selected' : 'hover:bg-hover')}
                  onMouseDown={event => event.preventDefault()}
                  onClick={() => void applyTableStyle(engine, style.name)}
                >
                  <img src={style.image} alt="" draggable={false} className="w-full rounded-[4px]" />
                </button>
              </Tooltip>
            ))}
          </div>
        </PanelSection>
      ))}
    </PanelFrame>
  );
}

interface CellStyle {
  name: string;
  custom: boolean;
  image: string;
}

const STYLE_GROUPS: {label: MessageDescriptor; size: number}[] = [
  {label: message('Good, bad and neutral'), size: 4},
  {label: message('Data and model'), size: 8},
  {label: message('Titles and headings'), size: 6},
  {label: message('Themed cell styles'), size: 24},
  {label: message('Number format'), size: 5},
];

function useCellStyles() {
  const engine = useEngine();
  const count = useEngineValue('cell:styles', args => (args[0] as number) ?? 0, 0);
  const [styles, setStyles] = useState<{current: string | null; styles: CellStyle[]} | null>(null);
  useEffect(() => {
    let live = true;
    engine.client.host<{current: string | null; styles: CellStyle[]}>('cellStyles').then(
      result => live && setStyles(result),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [engine, count]);
  return styles;
}

export function CellStyleGallery({close}: {close: () => void}) {
  const engine = useEngine();
  const data = useCellStyles();
  const current = useCellFormat(format => format.style, null);
  const enabled = useCanFormatCells();
  const sections = useMemo(() => {
    const all = data?.styles ?? [];
    const custom = all.filter(style => style.custom);
    const builtIn = all.filter(style => !style.custom);
    const out: {label: MessageDescriptor; styles: CellStyle[]}[] = [];
    if (custom.length) out.push({label: message('Custom'), styles: custom});
    let at = 0;
    STYLE_GROUPS.forEach(group => {
      const slice = builtIn.slice(at, at + group.size);
      at += group.size;
      if (slice.length) out.push({label: group.label, styles: slice});
    });
    if (at < builtIn.length) out.push({label: message('More'), styles: builtIn.slice(at)});
    return out;
  }, [data]);
  return (
    <div className="flex w-[452px] flex-col" data-cell-styles>
      {sections.map(section => (
        <div key={section.label.message}>
          <div className="px-6 pb-4 pt-8 text-xs text-muted">
            <Trans {...section.label} />
          </div>
          <div className="grid grid-cols-4 gap-4">
            {section.styles.map(style => (
              <Tooltip key={style.name} label={style.name} placement="bottom" delay={600}>
                <button
                  type="button"
                  aria-label={style.name}
                  aria-pressed={style.name === current}
                  disabled={!enabled}
                  data-cell-style={style.name}
                  className={clsx('docs-press flex h-36 items-center justify-center overflow-hidden rounded-[10px] px-4 outline-none disabled:opacity-40', style.name === current ? 'bg-selected' : 'hover:bg-hover')}
                  onMouseDown={event => event.preventDefault()}
                  onClick={() => {
                    close();
                    void engine.client.host('cellApplyStyle', style.name);
                  }}
                >
                  <img src={style.image} alt="" draggable={false} className="max-h-full max-w-full rounded-[4px]" />
                </button>
              </Tooltip>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
