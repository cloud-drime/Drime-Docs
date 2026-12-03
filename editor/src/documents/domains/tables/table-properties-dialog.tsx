import {ReactNode, useReducer, useState} from 'react';
import clsx from 'clsx';
import {
  AlignCenterIcon,
  AlignLeftIcon,
  AlignRightIcon,
  BorderAllIcon,
  BorderInnerIcon,
  BorderNoneIcon,
  BorderOuterIcon,
  TableGridIcon,
} from '@drime-docs/icons';
import {Button, Checkbox, Dialog, DialogBody, DialogFooter, DialogHeader, PillTabs, Radio, TextField, useDialogContext} from '../../../ui';
import {Trans} from '../../../i18n';
import {BorderDiagram, BorderPresetsHint, IconAction} from './table-border-controls';
import {useEnterToConfirm} from './table-dialogs';
import {TabPane} from '../../../shell/engine-dialog';
import {BorderSizeSelect, CmField, ColorField, FieldGroup, NumberField, SelectField} from './table-fields';
import {MarginSide, PositionValues, TablePropertiesModel} from './table-properties-model';
import {ANCHOR, TABLE_ALIGN, TEXT_DIRECTION, VALIGN, type Wire, X_ALIGN, Y_ALIGN} from './table-wire';

type TabKey = 'table' | 'row' | 'cell' | 'borders' | 'position' | 'wrap' | 'alt';

type Tools = {model: TablePropertiesModel; edit: (action: () => void) => void};

const WIDTH_UNITS = [
  {value: 0, label: <Trans message="Centimeter" />},
  {value: 1, label: <Trans message="Percent" />},
];

const MARGIN_ROWS: {side: MarginSide; label: ReactNode}[][] = [
  [
    {side: 'Top', label: <Trans message="Top" />},
    {side: 'Left', label: <Trans message="Left" />},
  ],
  [
    {side: 'Bottom', label: <Trans message="Bottom" />},
    {side: 'Right', label: <Trans message="Right" />},
  ],
];

function MarginsGrid({value, max, onChange, disabled}: {value: Record<MarginSide, number | null>; max: (side: MarginSide) => number; onChange: (side: MarginSide, value: number) => void; disabled?: boolean}) {
  return (
    <div className="grid grid-cols-2 gap-8">
      {MARGIN_ROWS.flat().map(({side, label}) => (
        <CmField key={side} label={label} value={value[side]} min={0} max={max(side)} disabled={disabled} onChange={next => onChange(side, next)} />
      ))}
    </div>
  );
}

const verticalMax = (side: MarginSide) => (side === 'Left' || side === 'Right' ? 9.34 : 55.87);

function TableTab({model, edit}: Tools) {
  return (
    <div className="flex flex-col gap-18">
      <FieldGroup title={<Trans message="Table size" />}>
        <div className="flex items-end gap-10">
          <Checkbox size="sm" className="mb-8" checked={model.widthEnabled} onChange={event => edit(() => model.setWidthEnabled(event.target.checked))} />
          <NumberField
            className="flex-auto"
            label={<Trans message="Width" />}
            value={model.width}
            unit={model.widthPercent ? '%' : 'cm'}
            step={model.widthPercent ? 1 : 0.1}
            decimals={2}
            min={0}
            max={model.maxTableWidth}
            disabled={!model.widthEnabled}
            onChange={value => edit(() => model.setWidth(value))}
          />
          <SelectField
            className="flex-auto"
            label={<Trans message="Measure in" />}
            value={model.widthPercent ? 1 : 0}
            options={WIDTH_UNITS}
            disabled={!model.widthEnabled}
            onChange={value => edit(() => model.setWidthPercent(value === 1))}
          />
        </div>
        <Checkbox size="sm" checked={model.autofit} disabled={model.autofitDisabled} onChange={event => edit(() => model.setAutofit(event.target.checked))}>
          <Trans message="Automatically resize to fit contents" />
        </Checkbox>
      </FieldGroup>
      <FieldGroup title={<Trans message="Default cell margins" />}>
        <MarginsGrid value={model.tableMargins} max={verticalMax} onChange={(side, value) => edit(() => model.setTableMargin(side, value))} />
      </FieldGroup>
      <FieldGroup title={<Trans message="Options" />}>
        <div className="flex items-end gap-10">
          <Checkbox size="sm" className="mb-8" checked={model.spacingEnabled} onChange={event => edit(() => model.setSpacingEnabled(event.target.checked))} />
          <CmField
            className="flex-auto"
            label={<Trans message="Spacing between cells" />}
            value={model.spacing}
            min={0}
            max={2.14}
            disabled={!model.spacingEnabled}
            onChange={value => edit(() => model.setSpacing(value))}
          />
        </div>
      </FieldGroup>
    </div>
  );
}

function RowTab({model, edit}: Tools) {
  return (
    <div className="flex flex-col gap-18">
      <FieldGroup title={<Trans message="Row size" />}>
        <CmField label={<Trans message="Height" />} value={model.rowHeight} min={0} max={55.88} onChange={value => edit(() => model.setRowHeight(value))} />
      </FieldGroup>
      <FieldGroup title={<Trans message="Options" />}>
        <Checkbox size="sm" checked={!!model.repeatHeader} disabled={model.repeatHeader === null} onChange={event => edit(() => model.setRepeatHeader(event.target.checked))}>
          <Trans message="Repeat as header row at the top of each page" />
        </Checkbox>
        <Checkbox size="sm" checked={!!model.canSplit} disabled={model.canSplit === null} onChange={event => edit(() => model.setCanSplit(event.target.checked))}>
          <Trans message="Allow row to break across pages" />
        </Checkbox>
      </FieldGroup>
    </div>
  );
}

function CellTab({model, edit}: Tools) {
  const widthActive = model.cellWidthState === true;
  return (
    <div className="flex flex-col gap-18">
      <FieldGroup title={<Trans message="Cell size" />}>
        <div className="flex items-end gap-10">
          <Checkbox
            size="sm"
            className="mb-8"
            checked={model.cellWidthState === true}
            isIndeterminate={model.cellWidthState === 'indeterminate'}
            onChange={event => edit(() => model.setCellWidthEnabled(event.target.checked))}
          />
          <NumberField
            className="flex-auto"
            label={<Trans message="Preferred width" />}
            value={model.cellWidth}
            unit={model.cellWidthPercent ? '%' : 'cm'}
            step={model.cellWidthPercent ? 1 : 0.1}
            decimals={2}
            min={0}
            max={model.cellWidthPercent ? model.maxTableWidth : 55.88}
            disabled={!widthActive}
            onChange={value => edit(() => model.setCellWidth(value))}
          />
          <SelectField
            className="flex-auto"
            label={<Trans message="Measure in" />}
            value={model.cellWidthPercent ? 1 : 0}
            options={WIDTH_UNITS}
            disabled={!widthActive}
            onChange={value => edit(() => model.setCellWidthPercent(value === 1))}
          />
        </div>
      </FieldGroup>
      <FieldGroup title={<Trans message="Cell margins" />}>
        <Checkbox
          size="sm"
          checked={model.cellMarginsState === true}
          isIndeterminate={model.cellMarginsState === 'indeterminate'}
          onChange={() => edit(() => model.toggleCellMargins())}
        >
          <Trans message="Use default margins" />
        </Checkbox>
        <MarginsGrid value={model.cellMargins} max={verticalMax} disabled={model.cellMarginsLocked} onChange={(side, value) => edit(() => model.setCellMargin(side, value))} />
      </FieldGroup>
      <FieldGroup title={<Trans message="Cell options" />}>
        <Checkbox size="sm" checked={model.wrapText} onChange={event => edit(() => model.setWrapText(event.target.checked))}>
          <Trans message="Wrap text" />
        </Checkbox>
        <div className="grid grid-cols-2 gap-8">
          <SelectField
            label={<Trans message="Vertical alignment" />}
            value={model.vAlign ?? VALIGN.top}
            onChange={value => edit(() => model.setVerticalAlign(value))}
            options={[
              {value: VALIGN.top, label: <Trans message="Top" />},
              {value: VALIGN.center, label: <Trans message="Middle" />},
              {value: VALIGN.bottom, label: <Trans message="Bottom" />},
            ]}
          />
          <SelectField
            label={<Trans message="Text direction" />}
            value={model.direction ?? TEXT_DIRECTION.horizontal}
            onChange={value => edit(() => model.setTextDirection(value))}
            options={[
              {value: TEXT_DIRECTION.horizontal, label: <Trans message="Horizontal" />},
              {value: TEXT_DIRECTION.rotateDown, label: <Trans message="Rotate text down" />},
              {value: TEXT_DIRECTION.rotateUp, label: <Trans message="Rotate text up" />},
            ]}
          />
        </div>
      </FieldGroup>
    </div>
  );
}

const PRESET_ICON = 'h-20 w-20';

function BordersTab({model, edit}: Tools) {
  const spacing = model.spacingEnabled;
  const showTableBack = spacing || model.allTable;
  const showCellBack = spacing || !model.allTable;
  return (
    <div className="flex flex-col gap-14">
      <div className="grid grid-cols-2 gap-8">
        <BorderSizeSelect label={<Trans message="Border size" />} value={model.borderPt} onChange={value => edit(() => (model.borderPt = value))} />
        <ColorField label={<Trans message="Border color" />} value={model.borderColor} nullLabel="Automatic" onChange={value => edit(() => (model.borderColor = value))} />
      </div>
      <BorderPresetsHint />
      <div className="flex items-center gap-16">
        <BorderDiagram model={model} spacing={spacing} onToggle={target => edit(() => model.toggleBorder(target, spacing))} />
        {spacing ? (
          <div className="grid grid-cols-2 gap-4">
            <PresetButton label={<Trans message="Set borders for inner cells only" />} onClick={() => edit(() => model.applyBorderPreset('lrtbcm', ''))}>
              <BorderAllIcon className={PRESET_ICON} />
            </PresetButton>
            <PresetButton label={<Trans message="Set outer border and borders for all inner cells" />} onClick={() => edit(() => model.applyBorderPreset('lrtbcm', 'lrtb'))}>
              <TableGridIcon className={PRESET_ICON} />
            </PresetButton>
            <PresetButton label={<Trans message="Set no borders" />} onClick={() => edit(() => model.applyBorderPreset('', ''))}>
              <BorderNoneIcon className={PRESET_ICON} />
            </PresetButton>
            <PresetButton label={<Trans message="Set outer border only" />} onClick={() => edit(() => model.applyBorderPreset('', 'lrtb'))}>
              <BorderOuterIcon className={PRESET_ICON} />
            </PresetButton>
            <PresetButton
              label={<Trans message="Set vertical and horizontal lines for inner cells only" />}
              disabled={model.innerBordersDisabled}
              onClick={() => edit(() => model.applyBorderPreset('cm', ''))}
            >
              <BorderInnerIcon className={PRESET_ICON} />
            </PresetButton>
            <PresetButton
              label={<Trans message="Set outer border and vertical and horizontal lines for inner cells" />}
              disabled={model.innerBordersDisabled}
              onClick={() => edit(() => model.applyBorderPreset('cm', 'lrtb'))}
            >
              <BorderAllIcon className={PRESET_ICON} />
            </PresetButton>
            <PresetButton label={<Trans message="Set outer borders for inner cells only" />} onClick={() => edit(() => model.applyBorderPreset('lrtb', ''))}>
              <BorderOuterIcon className={PRESET_ICON} />
            </PresetButton>
            <PresetButton label={<Trans message="Set table outer border and outer borders for inner cells" />} onClick={() => edit(() => model.applyBorderPreset('lrtb', 'lrtb'))}>
              <TableGridIcon className={PRESET_ICON} />
            </PresetButton>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <PresetButton label={<Trans message="Set outer border and all inner lines" />} onClick={() => edit(() => model.applyBorderPreset('lrtbcm'))}>
              <BorderAllIcon className={PRESET_ICON} />
            </PresetButton>
            <PresetButton label={<Trans message="Set no borders" />} onClick={() => edit(() => model.applyBorderPreset(''))}>
              <BorderNoneIcon className={PRESET_ICON} />
            </PresetButton>
            <PresetButton
              label={<Trans message="Set inner lines only" />}
              disabled={model.innerBordersDisabled}
              onClick={() => edit(() => model.applyBorderPreset('cm'))}
            >
              <BorderInnerIcon className={PRESET_ICON} />
            </PresetButton>
            <PresetButton label={<Trans message="Set outer border only" />} onClick={() => edit(() => model.applyBorderPreset('lrtb'))}>
              <BorderOuterIcon className={PRESET_ICON} />
            </PresetButton>
          </div>
        )}
      </div>
      <div className="grid grid-cols-2 gap-8">
        {showCellBack && (
          <ColorField
            label={<Trans message="Cell background" />}
            value={model.cellColor}
            nullLabel="No fill"
            emptyText={<Trans message="No fill" />}
            onChange={value => edit(() => model.setCellColor(value))}
          />
        )}
        {showTableBack && (
          <ColorField
            label={<Trans message="Table background" />}
            value={model.tableColor}
            nullLabel="No fill"
            emptyText={<Trans message="No fill" />}
            onChange={value => edit(() => model.setTableColor(value))}
          />
        )}
      </div>
    </div>
  );
}

function PresetButton({label, children, onClick, disabled}: {label: ReactNode; children: ReactNode; onClick: () => void; disabled?: boolean}) {
  return (
    <IconAction label={label} disabled={disabled} className="!h-[42px] !w-[42px] border border-divider" onClick={onClick}>
      {children}
    </IconAction>
  );
}

const H_RELATIVE = [
  {value: ANCHOR.margin as number, label: <Trans message="Margin" />},
  {value: ANCHOR.page as number, label: <Trans message="Page" />},
  {value: ANCHOR.text as number, label: <Trans message="Text" />},
];

function PositionTab({model, edit}: Tools) {
  const horizontalAlign = model.horizontalMode === 'align';
  const verticalAlign = model.verticalMode === 'align';
  return (
    <div className="flex flex-col gap-18">
      <FieldGroup title={<Trans message="Horizontal" />}>
        <div className="grid grid-cols-[auto_1fr_1fr] items-end gap-8">
          <Radio name="table-horizontal" value="align" className="mb-8" checked={horizontalAlign} onChange={() => edit(() => model.setHorizontalMode('align'))} />
          <SelectField
            label={<Trans message="Alignment" />}
            value={model.hAlign}
            disabled={!horizontalAlign}
            onChange={value => edit(() => model.setHorizontalAlign(value))}
            options={[
              {value: X_ALIGN.left as number, label: <Trans message="Left" />},
              {value: X_ALIGN.center as number, label: <Trans message="Center" />},
              {value: X_ALIGN.right as number, label: <Trans message="Right" />},
            ]}
          />
          <SelectField label={<Trans message="Relative to" />} value={model.hAlignFrom} disabled={!horizontalAlign} options={H_RELATIVE} onChange={value => edit(() => model.setHorizontalRelative(value))} />
          <Radio name="table-horizontal" value="position" className="mb-8" checked={!horizontalAlign} onChange={() => edit(() => model.setHorizontalMode('position'))} />
          <CmField label={<Trans message="Position" />} value={model.x} min={-55.87} max={55.87} disabled={horizontalAlign} onChange={value => edit(() => model.setX(value))} />
          <SelectField label={<Trans message="To the right of" />} value={model.hPositionFrom} disabled={horizontalAlign} options={H_RELATIVE} onChange={value => edit(() => model.setHorizontalFrom(value))} />
        </div>
      </FieldGroup>
      <FieldGroup title={<Trans message="Vertical" />}>
        <div className="grid grid-cols-[auto_1fr_1fr] items-end gap-8">
          <Radio name="table-vertical" value="align" className="mb-8" checked={verticalAlign} onChange={() => edit(() => model.setVerticalMode('align'))} />
          <SelectField
            label={<Trans message="Alignment" />}
            value={model.tableVAlign}
            disabled={!verticalAlign}
            onChange={value => edit(() => model.setVerticalAlignment(value))}
            options={[
              {value: Y_ALIGN.top as number, label: <Trans message="Top" />},
              {value: Y_ALIGN.center as number, label: <Trans message="Center" />},
              {value: Y_ALIGN.bottom as number, label: <Trans message="Bottom" />},
            ]}
          />
          <SelectField label={<Trans message="Relative to" />} value={model.vAlignFrom} disabled={!verticalAlign} options={H_RELATIVE} onChange={value => edit(() => model.setVerticalRelative(value))} />
          <Radio name="table-vertical" value="position" className="mb-8" checked={!verticalAlign} onChange={() => edit(() => model.setVerticalMode('position'))} />
          <CmField label={<Trans message="Position" />} value={model.y} min={-55.87} max={55.87} disabled={verticalAlign} onChange={value => edit(() => model.setY(value))} />
          <SelectField label={<Trans message="Below" />} value={model.vPositionFrom} disabled={verticalAlign} options={H_RELATIVE} onChange={value => edit(() => model.setVerticalFrom(value))} />
        </div>
      </FieldGroup>
      <FieldGroup title={<Trans message="Options" />}>
        <div className="flex gap-24">
          <Checkbox size="sm" checked={model.moveWithText} onChange={event => edit(() => model.setMoveWithText(event.target.checked))}>
            <Trans message="Move object with text" />
          </Checkbox>
          <Checkbox
            size="sm"
            checked={model.overlap === true}
            isIndeterminate={model.overlap === 'indeterminate'}
            onChange={event => edit(() => model.setOverlap(event.target.checked))}
          >
            <Trans message="Allow overlap" />
          </Checkbox>
        </div>
      </FieldGroup>
    </div>
  );
}

function WrapChoice({active, disabled, onClick, label, children}: {active: boolean; disabled?: boolean; onClick: () => void; label: ReactNode; children: ReactNode}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      className={clsx(
        'docs-press flex h-[72px] w-[112px] flex-col items-center justify-center gap-6 rounded-xl border border-divider text-xs outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-40',
        active ? 'bg-selected' : 'enabled:hover:bg-hover',
      )}
      onClick={onClick}
    >
      {children}
      {label}
    </button>
  );
}

function WrapTab({model, edit}: Tools) {
  return (
    <div className="flex flex-col gap-18">
      <FieldGroup title={<Trans message="Wrapping style" />}>
        <div className="flex gap-8">
          <WrapChoice active={model.inline} label={<Trans message="Inline table" />} onClick={() => edit(() => model.setInline())}>
            <InlineGlyph />
          </WrapChoice>
          <WrapChoice active={!model.inline} disabled={!model.canBeFlow} label={<Trans message="Flow table" />} onClick={() => edit(() => model.setFlow())}>
            <FlowGlyph />
          </WrapChoice>
        </div>
      </FieldGroup>
      {model.inline ? (
        <FieldGroup title={<Trans message="Alignment" />}>
          <div className="flex items-end gap-8">
            <WrapChoice active={model.align === TABLE_ALIGN.left} label={<Trans message="Left" />} onClick={() => edit(() => model.setAlignment(TABLE_ALIGN.left))}>
              <AlignLeftIcon size="sm" />
            </WrapChoice>
            <WrapChoice active={model.align === TABLE_ALIGN.center} label={<Trans message="Center" />} onClick={() => edit(() => model.setAlignment(TABLE_ALIGN.center))}>
              <AlignCenterIcon size="sm" />
            </WrapChoice>
            <WrapChoice active={model.align === TABLE_ALIGN.right} label={<Trans message="Right" />} onClick={() => edit(() => model.setAlignment(TABLE_ALIGN.right))}>
              <AlignRightIcon size="sm" />
            </WrapChoice>
            <CmField
              className="flex-auto"
              label={<Trans message="Indent from left" />}
              value={model.indent}
              min={-38.09}
              max={38.09}
              disabled={model.indentDisabled}
              onChange={value => edit(() => model.setIndent(value))}
            />
          </div>
        </FieldGroup>
      ) : (
        <FieldGroup title={<Trans message="Distance from text" />}>
          <MarginsGrid value={model.distance} max={verticalMax} onChange={(side, value) => edit(() => model.setDistance(side, value))} />
        </FieldGroup>
      )}
    </div>
  );
}

function AltTab({model, edit}: Tools) {
  return (
    <div className="flex flex-col gap-14">
      <TextField size="sm" label={<Trans message="Title" />} value={model.altTitle} onChange={event => edit(() => model.setAltTitle(event.target.value))} />
      <TextField
        size="sm"
        inputElementType="textarea"
        rows={5}
        label={<Trans message="Description" />}
        value={model.altDescription}
        onChange={event => edit(() => model.setAltDescription(event.target.value))}
      />
      <div className="text-xs text-muted">
        <Trans message="A text description of the image, shape, chart or table, read aloud to people with vision or cognitive impairments." />
      </div>
    </div>
  );
}

export interface TablePropertiesProps {
  table: Wire;
  positions: PositionValues;
}

export function TablePropertiesDialog({table, positions}: TablePropertiesProps) {
  const {close} = useDialogContext();
  const [model] = useState(() => new TablePropertiesModel(table, positions));
  const [, render] = useReducer((tick: number) => tick + 1, 0);
  const [tab, setTab] = useState<TabKey>('table');
  const edit = (action: () => void) => {
    action();
    render();
  };
  const tools: Tools = {model, edit};
  const onKeyDown = useEnterToConfirm(() => close(model.build()));

  const items: {key: TabKey; label: ReactNode; disabled?: boolean}[] = [
    {key: 'table', label: <Trans message="Table" />},
    {key: 'row', label: <Trans message="Row" />},
    {key: 'cell', label: <Trans message="Cell" />},
    {key: 'borders', label: <Trans message="Borders & background" />},
    {key: 'wrap', label: <Trans message="Text wrapping" />},
    {key: 'position', label: <Trans message="Position" />, disabled: model.inline},
    {key: 'alt', label: <Trans message="Alternative text" />},
  ];

  return (
    <Dialog size="lg">
      <DialogHeader>
        <Trans message="Table properties" />
      </DialogHeader>
      <DialogBody>
        <div className="flex flex-col gap-16" onKeyDown={onKeyDown}>
          <PillTabs
            size="sm"
            items={items}
            value={tab}
            onChange={next => {
              if (next === 'cell') model.syncCellMarginsFromTable();
              setTab(next);
            }}
          />
          <div className="grid">
            <TabPane active={tab === 'table'}>
              <TableTab {...tools} />
            </TabPane>
            <TabPane active={tab === 'row'}>
              <RowTab {...tools} />
            </TabPane>
            <TabPane active={tab === 'cell'}>
              <CellTab {...tools} />
            </TabPane>
            <TabPane active={tab === 'borders'}>
              <BordersTab {...tools} />
            </TabPane>
            <TabPane active={tab === 'position'}>
              <PositionTab {...tools} />
            </TabPane>
            <TabPane active={tab === 'wrap'}>
              <WrapTab {...tools} />
            </TabPane>
            <TabPane active={tab === 'alt'}>
              <AltTab {...tools} />
            </TabPane>
          </div>
        </div>
      </DialogBody>
      <DialogFooter>
        <Button onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" onClick={() => close(model.build())}>
          <Trans message="OK" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

function InlineGlyph() {
  return (
    <svg width="44" height="30" viewBox="0 0 44 30" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round">
      <path d="M2 4h40M2 26h40" opacity={0.5} />
      <path d="M12 9h20v12H12zM22 9v12M12 15h20" />
    </svg>
  );
}

function FlowGlyph() {
  return (
    <svg width="44" height="30" viewBox="0 0 44 30" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round">
      <path d="M2 5h40M2 25h40M26 12h16M26 18h16" opacity={0.5} />
      <path d="M4 9h18v12H4zM13 9v12M4 15h18" />
    </svg>
  );
}

