import {ReactNode} from 'react';
import clsx from 'clsx';
import {
  CalculatorIcon,
  DistributeColumnsIcon,
  DistributeRowsIcon,
  PaperIcon,
  RowsColumnsIcon,
  SettingsIcon,
  TableGridIcon,
  TextHorizontalIcon,
  TextRotateDownIcon,
  TextRotateUpIcon,
  VerticalAlignBottomIcon,
  VerticalAlignMiddleIcon,
  VerticalAlignTopIcon,
} from '@drime-docs/icons';
import {Checkbox} from '../../../ui';
import {message, Trans} from '../../../i18n';
import {cmd, sep} from '../../../commands/command';
import {useCommand, useCommandRunner} from '../../../commands/command-context';
import {PANEL_MENU_TRIGGER, PanelActionRow, PanelEmpty, PanelFrame, PanelSection} from '../../../shell/panels/panel-frame';
import {useEngine, useEngineCall} from '../../../engine/engine-context';
import {ToolMenu} from '../../../shell/toolbar/toolbar-kit';
import {BORDER_POSITIONS} from './border-positions';
import {IconAction} from './table-border-controls';
import {BorderSizeSelect, CmField, ColorField} from './table-fields';
import {TableStyleGallery} from './table-style-gallery';
import {useBorderStyle, useCurrentBorder, useTableContextFlag, useTableProps} from './table-state';
import {cellsBackground, cmToMm, colorToHex, LOOK_FLAGS, LookFlag, mmToCm, TABLE_LAYOUT, tableLook, tableProps, TEXT_DIRECTION, VALIGN, type Wire} from './table-wire';

const ROWS_AND_COLUMNS_MENU = [
  cmd('tables.select-row'),
  cmd('tables.select-column'),
  cmd('tables.select-cell'),
  cmd('tables.select-table'),
  sep,
  cmd('tables.insert-row-above'),
  cmd('tables.insert-row-below'),
  cmd('tables.insert-column-left'),
  cmd('tables.insert-column-right'),
  sep,
  cmd('tables.delete-row'),
  cmd('tables.delete-column'),
  cmd('tables.delete-table'),
  sep,
  cmd('tables.merge'),
  cmd('tables.split'),
];

const LOOK_LABELS: Record<LookFlag, ReturnType<typeof message>> = {
  FirstRow: message('Header'),
  LastRow: message('Total'),
  BandHor: message('Banded'),
  FirstCol: message('First'),
  LastCol: message('Last'),
  BandVer: message('Banded'),
};

function CheckRow({checked, disabled, onChange, children}: {checked: boolean; disabled?: boolean; onChange: (checked: boolean) => void; children: ReactNode}) {
  return (
    <Checkbox checked={checked} disabled={disabled} onChange={event => onChange(event.target.checked)}>
      {children}
    </Checkbox>
  );
}

function CommandButton({id, children, icon}: {id: string; children: ReactNode; icon: ReactNode}) {
  const {enabled, run} = useCommand(id);
  return (
    <PanelActionRow icon={icon} disabled={!enabled} onClick={() => run()}>
      {children}
    </PanelActionRow>
  );
}

function useApply() {
  const call = useEngineCall();
  const engine = useEngine();
  return (props: Wire, keepFocus?: boolean) => {
    void call('tblApply', props);
    if (!keepFocus) engine.focus();
  };
}

export function TableSettingsPanel() {
  const table = useTableProps();
  return (
    <PanelFrame title={<Trans message="Table settings" />} sections={!!table}>
      {table ? (
        <TablePanelBody table={table} />
      ) : (
        <PanelEmpty>
          <span className="flex flex-col items-center gap-10">
            <TableGridIcon size={35} />
            <Trans message="Place the cursor in a table to change its settings." />
          </span>
        </PanelEmpty>
      )}
    </PanelFrame>
  );
}

function TablePanelBody({table}: {table: Wire}) {
  const apply = useApply();
  const call = useEngineCall();
  const engine = useEngine();
  const style = useBorderStyle();
  const current = useCurrentBorder();
  const run = useCommandRunner();
  const locked = !useTableContextFlag('canEditTable');

  const look = table.TableLook as Wire | null;
  const autofit = table.TableLayout === TABLE_LAYOUT.autoFit;
  const direction = table.CellsTextDirection;
  const vAlign = table.CellsVAlign;

  const shading = table.CellsBackground?.Value === 0 ? colorToHex(table.CellsBackground.Color) : null;
  const applyColor = (next: string | null) => apply(cellsBackground(next));
  const distribute = (columns: boolean) => {
    void call('asc_DistributeTableCells', columns);
    engine.focus();
  };

  return (
    <>
      <PanelSection title={<Trans message="Rows & columns" />}>
        <ToolMenu
          label={<Trans message="Rows & columns" />}
          disabled={locked}
          triggerClassName={PANEL_MENU_TRIGGER}
          trigger={
            <>
              <RowsColumnsIcon size="sm" />
              <span className="flex-auto text-left text-sm">
                <Trans message="Rows & columns" />
              </span>
            </>
          }
          width={260}
          nodes={ROWS_AND_COLUMNS_MENU}
        />
        <div className="grid grid-cols-2 gap-8">
          <CmField
            label={<Trans message="Height" />}
            value={mmToCm(table.RowHeight)}
            min={0}
            max={55.88}
            disabled={locked}
            onChange={value => apply(tableProps({RowHeight: cmToMm(value)}), true)}
          />
          <CmField
            label={<Trans message="Width" />}
            value={mmToCm(table.ColumnWidth)}
            min={0}
            max={55.88}
            disabled={locked}
            onChange={value => apply(tableProps({ColumnWidth: cmToMm(value)}), true)}
          />
        </div>
        <div className="flex gap-8">
          <IconAction label={<Trans message="Distribute rows" />} disabled={locked} onClick={() => distribute(false)}>
            <DistributeRowsIcon size="sm" />
          </IconAction>
          <IconAction label={<Trans message="Distribute columns" />} disabled={locked} onClick={() => distribute(true)}>
            <DistributeColumnsIcon size="sm" />
          </IconAction>
        </div>
      </PanelSection>

      <PanelSection title={<Trans message="Select from template" />}>
        <TableStyleGallery currentId={(table.TableStyle as string) ?? null} disabled={locked} />
        <div className="grid grid-cols-2 gap-x-16 gap-y-4">
          <div className="col-span-2 text-xs font-semibold text-muted">
            <Trans message="Rows" />
          </div>
          {LOOK_FLAGS.slice(0, 3).map(flag => (
            <CheckRow key={flag} checked={!!look?.[flag]} disabled={locked} onChange={value => apply(tableLook(look, flag, value))}>
              <Trans {...LOOK_LABELS[flag]} />
            </CheckRow>
          ))}
          <div className="col-span-2 mt-6 text-xs font-semibold text-muted">
            <Trans message="Columns" />
          </div>
          {LOOK_FLAGS.slice(3).map(flag => (
            <CheckRow key={flag} checked={!!look?.[flag]} disabled={locked} onChange={value => apply(tableLook(look, flag, value))}>
              <Trans {...LOOK_LABELS[flag]} />
            </CheckRow>
          ))}
        </div>
      </PanelSection>

      <PanelSection title={<Trans message="Border style" />}>
        <div className="grid grid-cols-2 gap-8">
          <BorderSizeSelect label={<Trans message="Size" />} value={current.pt} disabled={locked} onChange={next => run('tables.border-width', next)} />
          <ColorField
            label={<Trans message="Color" />}
            value={current.color === undefined ? style.color : current.color}
            nullLabel="Automatic"
            disabled={locked}
            onChange={next => run('tables.border-color', next)}
          />
        </div>
        <div className="grid grid-cols-5 gap-2">
          {BORDER_POSITIONS.map(position => (
            <IconAction
              key={position.id}
              label={<Trans {...position.label} />}
              disabled={locked}
              active={position.letters !== '' && style.target === position.letters}
              onClick={() => run(`tables.border-${position.id}`)}
            >
              <position.Icon size="sm" />
            </IconAction>
          ))}
        </div>
      </PanelSection>

      <PanelSection title={<Trans message="Cell" />}>
        <ColorField
          label={<Trans message="Background color" />}
          value={shading}
          nullLabel="No fill"
          emptyText={<Trans message="No fill" />}
          disabled={locked}
          onChange={applyColor}
        />
        <div className="flex items-center justify-between gap-8">
          <div className="flex gap-2">
            <ChoiceButton active={vAlign === VALIGN.top} disabled={locked} label={<Trans message="Top" />} onClick={() => apply(tableProps({CellsVAlign: VALIGN.top}))}>
              <VerticalAlignTopIcon size="sm" />
            </ChoiceButton>
            <ChoiceButton active={vAlign === VALIGN.center} disabled={locked} label={<Trans message="Middle" />} onClick={() => apply(tableProps({CellsVAlign: VALIGN.center}))}>
              <VerticalAlignMiddleIcon size="sm" />
            </ChoiceButton>
            <ChoiceButton active={vAlign === VALIGN.bottom} disabled={locked} label={<Trans message="Bottom" />} onClick={() => apply(tableProps({CellsVAlign: VALIGN.bottom}))}>
              <VerticalAlignBottomIcon size="sm" />
            </ChoiceButton>
          </div>
          <div className="flex gap-2">
            <ChoiceButton active={direction === TEXT_DIRECTION.horizontal} disabled={locked} label={<Trans message="Horizontal" />} onClick={() => apply(tableProps({CellsTextDirection: TEXT_DIRECTION.horizontal}))}>
              <TextHorizontalIcon size="sm" />
            </ChoiceButton>
            <ChoiceButton active={direction === TEXT_DIRECTION.rotateDown} disabled={locked} label={<Trans message="Rotate text down" />} onClick={() => apply(tableProps({CellsTextDirection: TEXT_DIRECTION.rotateDown}))}>
              <TextRotateDownIcon size="sm" />
            </ChoiceButton>
            <ChoiceButton active={direction === TEXT_DIRECTION.rotateUp} disabled={locked} label={<Trans message="Rotate text up" />} onClick={() => apply(tableProps({CellsTextDirection: TEXT_DIRECTION.rotateUp}))}>
              <TextRotateUpIcon size="sm" />
            </ChoiceButton>
          </div>
        </div>
      </PanelSection>

      <PanelSection title={<Trans message="Options" />}>
        <div className="flex flex-col gap-10">
          <CheckRow
            checked={!!table.RowsInHeader}
            disabled={locked || table.RowsInHeader === null}
            onChange={value => apply(tableProps({RowsInHeader: value}))}
          >
            <Trans message="Repeat as header row at the top of each page" />
          </CheckRow>
          <CheckRow
            checked={!!table.CanSplitRow}
            disabled={locked || table.CanSplitRow === null}
            onChange={value => apply(tableProps({CanSplitRow: value}))}
          >
            <Trans message="Allow row to break across pages" />
          </CheckRow>
          <CheckRow
            checked={autofit}
            disabled={locked || table.TableLayout === undefined}
            onChange={value => apply(tableProps({TableLayout: value ? TABLE_LAYOUT.autoFit : TABLE_LAYOUT.fixed}))}
          >
            <Trans message="Automatically resize to fit contents" />
          </CheckRow>
        </div>
      </PanelSection>

      <PanelSection>
        <div className="flex flex-col gap-2">
          <CommandButton id="tables.formula" icon={<CalculatorIcon size="sm" />}>
            <Trans message="Add formula" />
          </CommandButton>
          <CommandButton id="tables.table-to-text" icon={<PaperIcon size="sm" />}>
            <Trans message="Convert table to text" />
          </CommandButton>
          <CommandButton id="tables.properties" icon={<SettingsIcon size="sm" />}>
            <Trans message="Show advanced settings" />
          </CommandButton>
        </div>
      </PanelSection>
    </>
  );
}

function ChoiceButton({label, children, onClick, disabled, active}: {label: ReactNode; children: ReactNode; onClick: () => void; disabled?: boolean; active?: boolean}) {
  return (
    <IconAction label={label} active={active} disabled={disabled} onClick={onClick} className={clsx(active && 'text-main')}>
      {children}
    </IconAction>
  );
}

