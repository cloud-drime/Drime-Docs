import {Trans} from '../../../i18n';
import {ColorPicker} from '../../../shell/color/color-picker';
import {useCommandRunner} from '../../../commands/command-context';
import {useCurrentBorder, useTableField} from './table-state';
import {colorToHex, type HexColor} from './table-wire';

function MenuColorPanel({value, nullLabel, onPick, close}: {value: HexColor; nullLabel: 'No fill' | 'Automatic'; onPick: (color: HexColor) => void; close: () => void}) {
  return (
    <ColorPicker
      value={value}
      empty={[{kind: nullLabel === 'Automatic' ? 'auto' : 'none', label: <Trans message={nullLabel} />, active: value === null, onPick: () => onPick(null)}]}
      onChange={onPick}
      onDone={close}
    />
  );
}

export function ShadingMenuPanel({close}: {close: () => void}) {
  const run = useCommandRunner();
  const current = useTableField<HexColor>(table => (table.CellsBackground?.Value === 0 ? colorToHex(table.CellsBackground.Color) : null), null);
  return <MenuColorPanel value={current} nullLabel="No fill" close={close} onPick={color => run('tables.shading', color)} />;
}

export function BorderColorMenuPanel({close}: {close: () => void}) {
  const run = useCommandRunner();
  const {color} = useCurrentBorder();
  return <MenuColorPanel value={color ?? null} nullLabel="Automatic" close={close} onPick={next => run('tables.border-color', next)} />;
}
