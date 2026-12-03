import {KeyboardEvent, ReactNode, useEffect, useRef, useState} from 'react';
import clsx from 'clsx';
import {AnimatePresence, m, Reorder, useDragControls} from 'framer-motion';
import {
  BoldIcon,
  CheckIcon,
  ChevronDownIcon,
  CloseIcon,
  DeleteIcon,
  DragHandleIcon,
  GraphIcon,
  ItalicIcon,
  MinusIcon,
  PlusIcon,
  UnderlineIcon,
} from '@drime-docs/icons';
import {message, MessageDescriptor, Trans, useTrans} from '../i18n';
import {
  DialogTrigger,
  FIELD_FILL,
  FIELD_FILL_HOVER,
  FIELD_FOCUS_WITHIN,
  fieldClassName,
  IconButton,
  Option,
  type PrimitiveValue,
  Radio,
  RadioGroup,
  Select,
  SIDE_BUBBLE_TRANSITION,
  Switch,
  TextField,
  Tooltip,
} from '../ui';
import {PanelHeader} from '../shell/panels/panel-header';
import {OfficePopoverSurface} from '../shell/toolbar/office-popover-surface';
import {ColorButton} from '../shell/color/color-button';
import type {ChartAdapter, ChartHeadingFormat, ChartModel, ChartRangePicker, ChartRangeTarget, ChartSeriesRow} from './chart-adapter';
import {ChartGlyph} from './chart-glyph';
import {ChartPicker} from './chart-picker';
import {chartTypeEntry} from './chart-types';

const MIN_SIZE = 6;
const MAX_SIZE = 72;

type ChartTab = 'data' | 'settings';

function Section({title, action, children}: {title?: ReactNode; action?: ReactNode; children: ReactNode}) {
  return (
    <section className="flex flex-col gap-10">
      {(title || action) && (
        <div className="flex min-h-28 items-center justify-between gap-8">
          {title && <h3 className="text-sm font-semibold text-main">{title}</h3>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

function Row({label, children}: {label: ReactNode; children: ReactNode}) {
  return (
    <div className="flex min-h-34 items-center justify-between gap-8 text-sm">
      <span className="min-w-0 truncate">{label}</span>
      <div className="flex flex-shrink-0 items-center">{children}</div>
    </div>
  );
}

function SwitchRow({label, checked, disabled, onChange}: {label: MessageDescriptor; checked: boolean; disabled?: boolean; onChange: (checked: boolean) => void}) {
  const {trans} = useTrans();
  return (
    <div className="flex min-h-34 items-center justify-between gap-8">
      <h3 className="text-sm font-semibold text-main">
        <Trans {...label} />
      </h3>
      <Switch aria-label={trans(label)} checked={checked} disabled={disabled} onChange={event => onChange(event.target.checked)} />
    </div>
  );
}

function TextAction({children, onClick, disabled}: {children: ReactNode; onClick: () => void; disabled?: boolean}) {
  return (
    <button
      type="button"
      disabled={disabled}
      className="docs-press -mr-8 flex h-28 items-center rounded-lg px-8 text-sm font-semibold text-primary-dark outline-none transition-colors duration-150 hover:bg-primary/10 focus-visible:bg-primary/10 disabled:pointer-events-none disabled:opacity-40 dark:text-primary"
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function ToggleButton({label, active, disabled, onClick, children}: {label: MessageDescriptor; active: boolean; disabled?: boolean; onClick: () => void; children: ReactNode}) {
  const {trans} = useTrans();
  return (
    <Tooltip label={<Trans {...label} />} placement="bottom">
      <button
        type="button"
        aria-label={trans(label)}
        aria-pressed={active}
        disabled={disabled}
        className={clsx(
          'docs-press flex h-34 w-34 flex-shrink-0 items-center justify-center rounded-lg outline-none transition-colors duration-150',
          'disabled:pointer-events-none disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-primary/40',
          active ? 'bg-primary/15 text-primary-dark dark:text-primary' : 'text-main hover:bg-black/[0.06] dark:hover:bg-white/[0.08]',
        )}
        onClick={onClick}
      >
        {children}
      </button>
    </Tooltip>
  );
}

function DraftField({value, label, disabled, readOnly, onCommit}: {value: string; label: MessageDescriptor; disabled?: boolean; readOnly?: boolean; onCommit?: (value: string) => void}) {
  const {trans} = useTrans();
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const commit = () => {
    if (draft.trim() && draft !== value) onCommit?.(draft);
    else setDraft(value);
  };
  return (
    <TextField
      aria-label={trans(label)}
      value={draft}
      disabled={disabled}
      readOnly={readOnly || !onCommit}
      onChange={event => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
        event.stopPropagation();
        if (event.key === 'Enter') event.currentTarget.blur();
        if (event.key === 'Escape') {
          setDraft(value);
          event.currentTarget.blur();
        }
      }}
    />
  );
}

function TypeField({type, disabled, onPick}: {type: number; disabled?: boolean; onPick: (type: number) => void}) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  const entry = chartTypeEntry(type);
  return (
    <DialogTrigger type="popover" placement="bottom-start" offset={6} isOpen={open} onOpenChange={setOpen} triggerRef={anchor} moveFocusToDialog={false}>
      <button
        ref={anchor}
        type="button"
        disabled={disabled}
        aria-expanded={open}
        data-chart-type-field=""
        className={clsx(fieldClassName({size: 'md', disabled}), 'flex items-center gap-8 px-10')}
      >
        {entry && (
          <span className="text-primary">
            <ChartGlyph name={entry.glyph} depth={entry.depth} size={20} />
          </span>
        )}
        <span className="min-w-0 flex-auto truncate">{entry ? <Trans {...entry.label} /> : <Trans message="Custom chart" />}</span>
        <ChevronDownIcon size="sm" className={clsx('text-muted transition-transform duration-200', open && 'rotate-180')} />
      </button>
      <OfficePopoverSurface>
        <ChartPicker
          current={type}
          onPick={next => {
            setOpen(false);
            if (next !== type) onPick(next);
          }}
        />
      </OfficePopoverSurface>
    </DialogTrigger>
  );
}

function rowLabel(row: ChartSeriesRow, index: number, slices: boolean, trans: (descriptor: MessageDescriptor) => string) {
  if (row.name) return row.name;
  return slices ? trans(message('Slice :n', {values: {n: index + 1}})) : trans(message('Series :n', {values: {n: index + 1}}));
}

function sameTarget(a: ChartRangeTarget | null | undefined, b: ChartRangeTarget) {
  return !!a && a.field === b.field && (a.index ?? -1) === (b.index ?? -1);
}

function RangeField({
  target,
  value,
  label,
  placeholder,
  disabled,
  picker,
  onCommit,
}: {
  target: ChartRangeTarget;
  value: string;
  label: MessageDescriptor;
  placeholder?: MessageDescriptor;
  disabled?: boolean;
  picker?: ChartRangePicker;
  onCommit?: (value: string) => void;
}) {
  const {trans} = useTrans();
  const input = useRef<HTMLInputElement>(null);
  const active = !!picker && sameTarget(picker.active, target);
  useEffect(() => {
    if (!active) return;
    input.current?.focus({preventScroll: true});
    input.current?.scrollIntoView({block: 'nearest'});
  }, [active]);
  if (!picker) return <DraftField value={value} label={label} disabled={disabled} onCommit={onCommit} />;
  if (!active) {
    return (
      <button
        type="button"
        disabled={disabled}
        data-chart-range={target.field}
        className={clsx(fieldClassName({size: 'md', disabled}), 'truncate px-12')}
        onClick={() => picker.start(target)}
      >
        {value || <span className="text-muted">{placeholder ? <Trans {...placeholder} /> : <Trans {...label} />}</span>}
      </button>
    );
  }
  return (
    <div className="flex flex-col gap-4" data-chart-range-active={target.field}>
      <div className="flex h-42 min-w-0 items-center gap-6 rounded-xl border-2 border-primary bg-paper pl-12 pr-2 shadow-[0_0_0_4px_rgb(var(--docs-primary)/0.12)]">
        <span aria-hidden className="text-sm text-muted">
          =
        </span>
        <input
          ref={input}
          aria-label={trans(label)}
          value={picker.value}
          spellCheck={false}
          className="h-full min-w-0 flex-auto bg-transparent text-sm outline-none"
          onChange={event => picker.type(event.target.value)}
          onKeyDown={event => {
            event.stopPropagation();
            if (event.key === 'Enter') picker.commit();
            if (event.key === 'Escape') picker.cancel();
          }}
        />
        <IconButton size="sm" aria-label={trans(message('Apply'))} onMouseDown={event => event.preventDefault()} onClick={() => picker.commit()}>
          <CheckIcon />
        </IconButton>
        <IconButton size="sm" aria-label={trans(message('Cancel'))} onMouseDown={event => event.preventDefault()} onClick={() => picker.cancel()}>
          <CloseIcon />
        </IconButton>
      </div>
      {picker.error && <div className="text-xs text-danger">{picker.error}</div>}
    </div>
  );
}

function BubbleRange({
  target,
  value,
  label,
  disabled,
  picker,
  onCommit,
}: {
  target: ChartRangeTarget;
  value: string;
  label: MessageDescriptor;
  disabled?: boolean;
  picker?: ChartRangePicker;
  onCommit?: (value: string) => void;
}) {
  const {trans} = useTrans();
  const input = useRef<HTMLInputElement>(null);
  const active = !!picker && sameTarget(picker.active, target);
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  useEffect(() => {
    if (!active) return;
    input.current?.focus({preventScroll: true});
    input.current?.scrollIntoView({block: 'nearest'});
  }, [active]);
  const caption = (
    <span className="w-52 flex-shrink-0 truncate text-xs text-muted">
      <Trans {...label} />
    </span>
  );
  if (picker && active) {
    return (
      <div className="flex flex-col gap-4" data-chart-range-active={target.field}>
        <div className="flex h-36 min-w-0 items-center gap-6 rounded-lg border-2 border-primary bg-paper pl-8 pr-2">
          {caption}
          <input
            ref={input}
            aria-label={trans(label)}
            value={picker.value}
            spellCheck={false}
            className="h-full min-w-0 flex-auto bg-transparent text-sm outline-none"
            onChange={event => picker.type(event.target.value)}
            onKeyDown={event => {
              event.stopPropagation();
              if (event.key === 'Enter') picker.commit();
              if (event.key === 'Escape') picker.cancel();
            }}
          />
          <IconButton size="xs" aria-label={trans(message('Apply'))} onMouseDown={event => event.preventDefault()} onClick={() => picker.commit()}>
            <CheckIcon />
          </IconButton>
          <IconButton size="xs" aria-label={trans(message('Cancel'))} onMouseDown={event => event.preventDefault()} onClick={() => picker.cancel()}>
            <CloseIcon />
          </IconButton>
        </div>
        {picker.error && <div className="px-8 text-xs text-danger">{picker.error}</div>}
      </div>
    );
  }
  if (picker) {
    return (
      <button
        type="button"
        disabled={disabled}
        data-chart-range={target.field}
        className="flex h-36 w-full min-w-0 items-center gap-6 rounded-lg px-8 text-left text-sm outline-none transition-colors duration-150 hover:bg-black/[0.05] focus-visible:bg-black/[0.05] disabled:pointer-events-none dark:hover:bg-white/[0.06]"
        onClick={() => picker.start(target)}
      >
        {caption}
        <span className={clsx('min-w-0 flex-auto truncate', !value && 'text-muted')}>{value || '—'}</span>
      </button>
    );
  }
  return (
    <label className="flex h-36 min-w-0 items-center gap-6 rounded-lg px-8 text-sm">
      {caption}
      {onCommit ? (
        <input
          aria-label={trans(label)}
          value={draft}
          disabled={disabled}
          spellCheck={false}
          className="h-full min-w-0 flex-auto bg-transparent outline-none"
          onChange={event => setDraft(event.target.value)}
          onBlur={() => (draft.trim() && draft !== value ? onCommit(draft) : setDraft(value))}
          onKeyDown={event => {
            event.stopPropagation();
            if (event.key === 'Enter') event.currentTarget.blur();
          }}
        />
      ) : (
        <span className={clsx('min-w-0 flex-auto truncate', !value && 'text-muted')}>{value || '—'}</span>
      )}
    </label>
  );
}

function SeriesItem({
  row,
  index,
  label,
  frozen,
  canRemove,
  scatter,
  adapter,
  onDragEnd,
}: {
  row: ChartSeriesRow;
  index: number;
  label: string;
  frozen: boolean;
  canRemove: boolean;
  scatter: boolean;
  adapter: ChartAdapter;
  onDragEnd: () => void;
}) {
  const {trans} = useTrans();
  const controls = useDragControls();
  const data = adapter.data;
  const picker = data.picker;
  const picking = !!picker?.active && picker.active.index === index;
  const [expanded, setExpanded] = useState(false);
  const open = expanded || picking;
  const movable = !!data.moveSeries && !frozen;
  const dimmed = frozen && !picking;
  const toggle = () => setExpanded(value => !value);
  return (
    <Reorder.Item value={row} dragListener={false} dragControls={controls} onDragEnd={onDragEnd} className="flex items-center gap-4" data-chart-series={index}>
      <button
        type="button"
        aria-label={trans(message('Drag to reorder'))}
        disabled={!movable}
        className="flex h-32 w-20 flex-shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-muted outline-none transition-colors duration-150 hover:text-main active:cursor-grabbing disabled:cursor-default disabled:opacity-40"
        onPointerDown={event => movable && controls.start(event)}
      >
        <DragHandleIcon size="sm" />
      </button>
      <div className={clsx('min-w-0 flex-auto overflow-hidden rounded-xl transition-opacity duration-150', FIELD_FILL, dimmed && 'opacity-50')} data-chart-series-bubble={open ? 'open' : 'closed'}>
        <div className="flex h-40 min-w-0 items-stretch">
          <button
            type="button"
            disabled={dimmed}
            aria-expanded={open}
            className="min-w-0 flex-auto truncate px-12 text-left text-sm outline-none transition-colors duration-150 hover:bg-black/[0.04] focus-visible:bg-black/[0.04] disabled:pointer-events-none dark:hover:bg-white/[0.05]"
            onClick={toggle}
          >
            {label}
          </button>
          <span className="w-2 flex-shrink-0 bg-paper" />
          <IconButton
            size="sm"
            radius="rounded-none"
            className="h-auto w-36"
            disabled={dimmed}
            aria-label={trans(open ? message('Collapse') : message('Expand'))}
            aria-expanded={open}
            onClick={toggle}
          >
            <ChevronDownIcon className={clsx('transition-transform duration-200', open && 'rotate-180')} />
          </IconButton>
          {data.removeSeries && (
            <>
              <span className="w-2 flex-shrink-0 bg-paper" />
              <IconButton
                size="sm"
                radius="rounded-none"
                className="h-auto w-36 hover:text-danger"
                aria-label={trans(message('Remove series'))}
                disabled={frozen || !canRemove}
                onClick={() => data.removeSeries?.(index)}
              >
                <DeleteIcon />
              </IconButton>
            </>
          )}
        </div>
        <AnimatePresence initial={false}>
          {open && (
            <m.div
              key="details"
              initial={{height: 0, opacity: 0}}
              animate={{height: 'auto', opacity: 1}}
              exit={{height: 0, opacity: 0}}
              transition={SIDE_BUBBLE_TRANSITION}
              className="overflow-hidden"
            >
              <div className="flex flex-col gap-2 px-4 pb-4">
                {picker && (
                  <BubbleRange target={{field: 'name', index}} value={row.nameRange ?? ''} label={message('Name')} disabled={frozen && !sameTarget(picker.active, {field: 'name', index})} picker={picker} />
                )}
                {picker && scatter && (
                  <BubbleRange target={{field: 'x', index}} value={row.xRange ?? ''} label={message('X values')} disabled={frozen && !sameTarget(picker.active, {field: 'x', index})} picker={picker} />
                )}
                <BubbleRange
                  target={{field: 'values', index}}
                  value={row.range ?? ''}
                  label={scatter ? message('Y values') : message('Values')}
                  disabled={frozen && !sameTarget(picker?.active, {field: 'values', index})}
                  picker={picker}
                  onCommit={data.setSeriesRange ? value => data.setSeriesRange?.(index, value) : undefined}
                />
              </div>
            </m.div>
          )}
        </AnimatePresence>
      </div>
    </Reorder.Item>
  );
}

function SeriesList({chart, rows, adapter, frozen}: {chart: ChartModel; rows: ChartSeriesRow[]; adapter: ChartAdapter; frozen: boolean}) {
  const {trans} = useTrans();
  const [order, setOrder] = useState(rows);
  useEffect(() => setOrder(rows), [rows]);
  const finish = (row: ChartSeriesRow) => {
    const from = rows.findIndex(item => item.id === row.id);
    const to = order.findIndex(item => item.id === row.id);
    if (from >= 0 && to >= 0 && from !== to) adapter.data.moveSeries?.(from, to);
  };
  return (
    <Reorder.Group axis="y" values={order} onReorder={setOrder} className="flex flex-col gap-6">
      {order.map(row => {
        const index = rows.findIndex(item => item.id === row.id);
        return (
          <SeriesItem
            key={row.id}
            row={row}
            index={index}
            label={rowLabel(row, index, false, trans)}
            frozen={frozen}
            canRemove={rows.length > 1}
            scatter={!!chart.scatter}
            adapter={adapter}
            onDragEnd={() => finish(row)}
          />
        );
      })}
    </Reorder.Group>
  );
}

function DataTab({chart, adapter}: {chart: ChartModel; adapter: ChartAdapter}) {
  const {trans} = useTrans();
  const data = adapter.data;
  const picker = data.picker;
  const frozen = chart.locked || !!picker?.active;
  const rows = chart.dataSeries ?? (chart.slices ? [] : chart.series);
  const labelsTarget: ChartRangeTarget = {field: 'labels'};
  const pickingLabels = sameTarget(picker?.active, labelsTarget);
  const addSeries = picker ? () => picker.start({field: 'new'}) : data.addSeries;
  return (
    <div className="flex flex-col gap-20">
      <Section title={<Trans message="Chart type" />}>
        <div className={clsx(frozen && !chart.locked && 'pointer-events-none opacity-50')}>
          <TypeField type={chart.type} disabled={frozen} onPick={adapter.setType} />
        </div>
      </Section>
      {chart.range !== null && (
        <Section title={<Trans message="Data range" />}>
          <RangeField
            target={{field: 'range'}}
            value={chart.range}
            label={message('Data range')}
            disabled={frozen && !sameTarget(picker?.active, {field: 'range'})}
            picker={picker}
            onCommit={data.setRange}
          />
        </Section>
      )}
      {chart.split && data.setSplit && (
        <Section title={<Trans message="Data split by" />}>
          <RadioGroup disabled={frozen}>
            <Radio name="chart-split" checked={chart.split === 'rows'} onChange={() => data.setSplit?.('rows')}>
              <Trans message="Rows" />
            </Radio>
            <Radio name="chart-split" checked={chart.split === 'columns'} onChange={() => data.setSplit?.('columns')}>
              <Trans message="Columns" />
            </Radio>
          </RadioGroup>
        </Section>
      )}
      {chart.labels !== undefined && picker && (
        <Section
          title={chart.slices ? <Trans message="Slice labels" /> : <Trans message="Category labels" />}
          action={
            !chart.labels &&
            !pickingLabels && (
              <TextAction disabled={frozen} onClick={() => picker.start(labelsTarget)}>
                <Trans message="Add" />
              </TextAction>
            )
          }
        >
          {(chart.labels || pickingLabels) && (
            <RangeField target={labelsTarget} value={chart.labels ?? ''} label={chart.slices ? message('Slice labels') : message('Category labels')} disabled={frozen && !pickingLabels} picker={picker} />
          )}
        </Section>
      )}
      {(!!rows.length || !!addSeries) && (
        <Section
          title={<Trans message="Data series" />}
          action={
            addSeries && (
              <TextAction disabled={frozen} onClick={() => addSeries()}>
                <Trans message="Add" />
              </TextAction>
            )
          }
        >
          <SeriesList chart={chart} rows={rows} adapter={adapter} frozen={frozen} />
        </Section>
      )}
      {data.editData && (
        <button
          type="button"
          disabled={frozen}
          className={clsx('docs-press flex h-42 items-center justify-center rounded-xl text-sm text-main outline-none disabled:pointer-events-none disabled:opacity-40', FIELD_FILL, FIELD_FILL_HOVER)}
          aria-label={trans(message('Edit data'))}
          onClick={() => data.editData?.()}
        >
          <Trans message="Edit data" />
        </button>
      )}
    </div>
  );
}

function SizeStepper({value, disabled, onChange}: {value: number | null; disabled?: boolean; onChange: (size: number) => void}) {
  const {trans} = useTrans();
  const [draft, setDraft] = useState(value === null ? '' : String(value));
  useEffect(() => setDraft(value === null ? '' : String(value)), [value]);
  const set = (next: number) => {
    const clamped = Math.min(MAX_SIZE, Math.max(MIN_SIZE, Math.round(next * 2) / 2));
    setDraft(String(clamped));
    if (clamped !== value) onChange(clamped);
  };
  const commit = () => {
    const parsed = Number(draft.replace(',', '.'));
    if (Number.isFinite(parsed) && draft.trim()) set(parsed);
    else setDraft(value === null ? '' : String(value));
  };
  return (
    <div className={clsx('flex h-42 flex-shrink-0 items-center rounded-xl border border-transparent px-2', FIELD_FILL, FIELD_FOCUS_WITHIN)}>
      <IconButton size="sm" aria-label={trans(message('Decrease font size'))} disabled={disabled || value === null} onClick={() => set((value ?? MIN_SIZE) - 1)}>
        <MinusIcon />
      </IconButton>
      <input
        aria-label={trans(message('Font size'))}
        value={draft}
        disabled={disabled}
        inputMode="decimal"
        className="h-full w-[34px] bg-transparent text-center text-sm tabular-nums outline-none"
        onChange={event => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={event => {
          event.stopPropagation();
          if (event.key === 'Enter') event.currentTarget.blur();
        }}
      />
      <IconButton size="sm" aria-label={trans(message('Increase font size'))} disabled={disabled || value === null} onClick={() => set((value ?? MIN_SIZE) + 1)}>
        <PlusIcon />
      </IconButton>
    </div>
  );
}

function HeadingFormat({format, fonts, disabled, onChange}: {format: ChartHeadingFormat; fonts: string[]; disabled?: boolean; onChange: (format: Partial<ChartHeadingFormat>) => void}) {
  const {trans} = useTrans();
  const list = format.font && !fonts.includes(format.font) ? [format.font, ...fonts] : fonts;
  return (
    <>
      <div className="flex items-center gap-8">
        <Select
          className="min-w-0 flex-auto"
          aria-label={trans(message('Font'))}
          showSearchField={list.length > 12}
          disabled={disabled || !list.length}
          selectedValue={format.font ?? undefined}
          onSelectionChange={(value: PrimitiveValue) => onChange({font: String(value)})}
        >
          {list.map(font => (
            <Option key={font} value={font}>
              {font}
            </Option>
          ))}
        </Select>
        <SizeStepper value={format.size} disabled={disabled} onChange={size => onChange({size})} />
      </div>
      <div className={clsx('flex h-42 items-center gap-2 self-start rounded-xl px-4', FIELD_FILL)}>
        <ToggleButton label={message('Bold')} active={format.bold} disabled={disabled} onClick={() => onChange({bold: !format.bold})}>
          <BoldIcon size="sm" />
        </ToggleButton>
        <ToggleButton label={message('Italic')} active={format.italic} disabled={disabled} onClick={() => onChange({italic: !format.italic})}>
          <ItalicIcon size="sm" />
        </ToggleButton>
        <ToggleButton label={message('Underline')} active={format.underline} disabled={disabled} onClick={() => onChange({underline: !format.underline})}>
          <UnderlineIcon size="sm" />
        </ToggleButton>
      </div>
    </>
  );
}

function SettingsTab({chart, adapter, extra}: {chart: ChartModel; adapter: ChartAdapter; extra?: ReactNode}) {
  const {trans} = useTrans();
  const locked = chart.locked;
  return (
    <div className="flex flex-col gap-16 divide-y divide-divider [&>*+*]:pt-16">
      <Section>
        <SwitchRow label={message('Heading')} checked={chart.heading} disabled={locked} onChange={adapter.setHeading} />
        {chart.heading && (
          <>
            <DraftField value={chart.title} label={message('Chart title')} disabled={locked} onCommit={adapter.setTitle} />
            {chart.format && <HeadingFormat format={chart.format} fonts={adapter.fonts} disabled={locked} onChange={adapter.setFormat} />}
          </>
        )}
      </Section>
      <Section>
        <SwitchRow label={message('Legend')} checked={chart.legend} disabled={locked} onChange={adapter.setLegend} />
      </Section>
      <Section title={<Trans message="Chart style" />}>
        <Row label={<Trans message="Background color" />}>
          <ColorButton
            value={chart.background}
            label={trans(message('Background color'))}
            disabled={locked}
            empty={[{kind: 'none', label: <Trans message="No fill" />, active: chart.background === null, onPick: () => adapter.setBackground(null)}]}
            onChange={adapter.setBackground}
          />
        </Row>
        <Row label={<Trans message="Border color" />}>
          <ColorButton
            value={chart.border}
            label={trans(message('Border color'))}
            disabled={locked}
            empty={[{kind: 'none', label: <Trans message="No border" />, active: chart.border === null, onPick: () => adapter.setBorder(null)}]}
            onChange={adapter.setBorder}
          />
        </Row>
      </Section>
      {!!chart.series.length && (
        <Section title={chart.slices ? <Trans message="Slice colors" /> : <Trans message="Series color" />}>
          {chart.series.map((row, index) => (
            <Row key={row.id} label={rowLabel(row, index, chart.slices, trans)}>
              <ColorButton value={row.color} label={rowLabel(row, index, chart.slices, trans)} disabled={locked} onChange={color => adapter.setSeriesColor(index, color)} />
            </Row>
          ))}
        </Section>
      )}
      {extra}
    </div>
  );
}

export interface ChartPanelProps {
  adapter: ChartAdapter;
  title?: ReactNode;
  empty?: ReactNode;
  extra?: ReactNode;
  onClose?: () => void;
}

function PanelTabs({value, items, onChange}: {value: ChartTab; items: {key: ChartTab; label: ReactNode; disabled?: boolean}[]; onChange: (tab: ChartTab) => void}) {
  const {trans} = useTrans();
  const rail = useRef<HTMLDivElement>(null);
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const enabled = items.filter(item => !item.disabled);
    const index = enabled.findIndex(item => item.key === value);
    const next = enabled[(index + (event.key === 'ArrowRight' ? 1 : -1) + enabled.length) % enabled.length];
    if (!next) return;
    onChange(next.key);
    rail.current?.querySelector<HTMLElement>(`[data-key="${next.key}"]`)?.focus();
  };
  return (
    <div ref={rail} role="tablist" aria-label={trans(message('Chart settings'))} className="flex items-center gap-20 px-16 pt-6" onKeyDown={onKeyDown}>
      {items.map(item => {
        const active = item.key === value;
        return (
          <button
            key={item.key}
            type="button"
            role="tab"
            data-key={item.key}
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            disabled={item.disabled}
            className={clsx(
              'relative flex h-36 items-center text-sm font-medium outline-none transition-colors duration-150 focus-visible:text-main disabled:pointer-events-none disabled:text-disabled',
              active ? 'text-main' : 'text-muted hover:text-main',
            )}
            onClick={() => onChange(item.key)}
          >
            {item.label}
            <span
              aria-hidden
              className={clsx(
                'absolute inset-x-0 bottom-0 h-2 origin-center rounded-full bg-primary transition-transform duration-200 ease-out motion-reduce:transition-none',
                active ? 'scale-x-100' : 'scale-x-0',
              )}
            />
          </button>
        );
      })}
    </div>
  );
}

export function ChartPanel({adapter, title, empty, extra, onClose}: ChartPanelProps) {
  const [tab, setTab] = useState<ChartTab>('data');
  const chart = adapter.chart;
  return (
    <section className="flex h-full min-h-0 w-full min-w-0 flex-auto flex-col text-main" data-chart-panel="">
      <PanelHeader title={title ?? <Trans message="Chart" />} onClose={onClose} />
      {chart ? (
        <>
          <PanelTabs
            value={tab}
            onChange={setTab}
            items={[
              {key: 'data', label: <Trans message="Data" />},
              {key: 'settings', label: <Trans message="Settings" />, disabled: !!adapter.data.picker?.active},
            ]}
          />
          <div className="docs-scrollbar min-h-0 flex-auto overflow-y-auto px-16 pb-16 pt-14">
            {tab === 'data' ? <DataTab chart={chart} adapter={adapter} /> : <SettingsTab chart={chart} adapter={adapter} extra={extra} />}
          </div>
        </>
      ) : (
        <div className="flex min-h-0 flex-auto flex-col items-center justify-center gap-12 px-24 py-32 text-center" data-chart-panel-empty="">
          <span className="flex h-48 w-48 items-center justify-center rounded-2xl bg-alt text-muted">
            <GraphIcon size="md" />
          </span>
          <span className="max-w-[220px] text-sm text-muted">{empty}</span>
        </div>
      )}
    </section>
  );
}
