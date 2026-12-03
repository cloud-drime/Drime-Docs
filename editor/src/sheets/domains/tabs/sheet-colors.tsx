import {useContext} from 'react';
import {Trans} from '../../../i18n';
import {useCommand} from '../../../commands/command-context';
import {ColorPicker} from '../lazy-color-picker';
import {SheetIndexContext, useSheetList} from './sheet-state';

export function SheetColorRows({close}: {close: () => void}) {
  const list = useSheetList();
  const index = useContext(SheetIndexContext) ?? list.active;
  const sheet = list.sheets.find(item => item.index === index);
  const {run} = useCommand('tabs.color');
  return (
    <div data-sheets-tab-colors onKeyDown={event => event.stopPropagation()}>
      <ColorPicker
        value={sheet?.color ?? null}
        onChange={color => run({index, color})}
        onDone={close}
        empty={[{kind: 'none', label: <Trans message="Clear color" />, active: !sheet?.color, onPick: () => run({index, color: null})}]}
      />
    </div>
  );
}
