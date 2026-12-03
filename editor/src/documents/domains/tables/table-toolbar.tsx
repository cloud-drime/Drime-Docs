import clsx from 'clsx';
import {BorderAllIcon, CheckIcon, FillColorIcon, PenIcon, SettingsIcon} from '@drime-docs/icons';
import {message, Trans, useTrans} from '../../../i18n';
import {Tooltip} from '../../../ui';
import {useCommand, useCommandRunner, useEditorMode} from '../../../commands/command-context';
import {TOOL_CONTROL, ToolButton, ToolDropdown, ToolGroup} from '../../../shell/toolbar/toolbar-kit';
import {ColorTool} from '../../../shell/color/color-tool';
import {ColorBar} from '../../../shell/color/color-swatch';
import {ColorPicker} from '../../../shell/color/color-picker';
import {MENU_ROW} from '../../../shell/menus/menu-rows';
import {LinePreview} from '../../../media/parts';
import {BORDER_POSITIONS} from './border-positions';
import {BorderWeightIcon} from './icons';
import {useBorderStyle, useCurrentBorder, useTableContextFlag, useTableField} from './table-state';
import {BORDER_SIZES_PT, colorToHex, type HexColor} from './table-wire';

const GRID_ORDER = ['all', 'inner', 'outer', 'none', 'inner-vertical', 'inner-horizontal', 'left', 'right', 'top', 'bottom'];
const GRID = GRID_ORDER.map(id => BORDER_POSITIONS.find(position => position.id === id)!);

function useEditable() {
  const mode = useEditorMode();
  return useTableContextFlag('canEditTable') && mode !== 'view';
}

function WeightRow({checked, pt, onPick}: {checked: boolean; pt: number; onPick: () => void}) {
  return (
    <button type="button" role="menuitemradio" aria-checked={checked} className={MENU_ROW} onClick={onPick}>
      {pt > 0 ? <LinePreview width={Math.min(pt * 1.33, 8)} /> : <span className="w-[88px] flex-shrink-0" />}
      <span className="min-w-0 flex-auto">{pt === 0 ? <Trans message="No borders" /> : <Trans message=":size pt" values={{size: pt}} />}</span>
      {checked && <CheckIcon size="sm" className="flex-shrink-0" />}
    </button>
  );
}

function BorderWidthTool({disabled}: {disabled: boolean}) {
  const run = useCommandRunner();
  const {pt} = useCurrentBorder();
  return (
    <ToolDropdown label={<Trans message="Border width" />} name="table-border-width" disabled={disabled} width={220} trigger={<BorderWeightIcon size="sm" />}>
      {close => (
        <div role="group">
          {BORDER_SIZES_PT.map(size => (
            <WeightRow
              key={size}
              pt={size}
              checked={pt !== null && Math.abs(pt - size) < 0.01}
              onPick={() => {
                close();
                run('tables.border-width', size);
              }}
            />
          ))}
        </div>
      )}
    </ToolDropdown>
  );
}

function BorderColorTool({disabled}: {disabled: boolean}) {
  const run = useCommandRunner();
  const {color} = useCurrentBorder();
  const {color: last} = useBorderStyle();
  const shown: HexColor = color === undefined ? last : color;
  const label = <Trans message="Border color" />;
  return (
    <ToolDropdown
      label={label}
      name="table-border-color"
      disabled={disabled}
      triggerClassName="flex-col !gap-[2px]"
      caret={false}
      trigger={
        <>
          <PenIcon size="xs" />
          <ColorBar color={shown ?? '#000000'} />
        </>
      }
    >
      {close => (
        <ColorPicker
          value={color ?? null}
          title={label}
          empty={[{kind: 'auto', label: <Trans message="Automatic" />, active: color === null, onPick: () => run('tables.border-color', null)}]}
          onChange={next => run('tables.border-color', next)}
          onDone={close}
        />
      )}
    </ToolDropdown>
  );
}

function BorderSidesTool({disabled}: {disabled: boolean}) {
  const {target} = useBorderStyle();
  const Icon = BORDER_POSITIONS.find(position => position.letters === target)?.Icon ?? BorderAllIcon;
  return (
    <ToolDropdown label={<Trans message="Borders" />} name="table-borders" disabled={disabled} width={232} trigger={<Icon size="sm" />}>
      {close => (
        <div className="grid grid-cols-5 gap-2 p-4" onClick={close}>
          {GRID.map(position => (
            <ToolButton key={position.id} id={`tables.border-${position.id}`} />
          ))}
        </div>
      )}
    </ToolDropdown>
  );
}

function PanelButton() {
  const {enabled, run} = useCommand('tables.panel');
  const {trans} = useTrans();
  const label = message('All settings');
  return (
    <Tooltip label={<Trans {...label} />} placement="bottom">
      <button
        type="button"
        aria-label={trans(label)}
        disabled={!enabled}
        data-command="tables.panel"
        data-object-settings=""
        className={clsx(TOOL_CONTROL, 'gap-6 px-10 text-sm hover:bg-hover')}
        onMouseDown={event => event.preventDefault()}
        onClick={() => run()}
      >
        <SettingsIcon size="sm" />
        <Trans {...label} />
      </button>
    </Tooltip>
  );
}

export function TableTools() {
  const run = useCommandRunner();
  const editable = useEditable();
  const fill = useTableField<HexColor>(table => (table.CellsBackground?.Value === 0 ? colorToHex(table.CellsBackground.Color) : null), null);
  return (
    <>
      <ToolGroup>
        <ColorTool
          label={<Trans message="Background color" />}
          name="table-fill"
          glyph={<FillColorIcon size="xs" />}
          value={fill}
          emptyLabel={<Trans message="No fill" />}
          disabled={!editable}
          onPick={color => run('tables.shading', color)}
        />
        <BorderColorTool disabled={!editable} />
        <BorderWidthTool disabled={!editable} />
        <BorderSidesTool disabled={!editable} />
      </ToolGroup>
      <ToolGroup>
        <ToolButton id="tables.merge" />
        <ToolButton id="tables.unmerge" />
      </ToolGroup>
      <ToolGroup>
        <PanelButton />
      </ToolGroup>
    </>
  );
}
