import {message, Trans, useTrans} from '../../../i18n';
import {type MenuNode, cmd, sep} from '../../../commands/command';
import {useEngine} from '../../../engine/engine-context';
import {ToolButton, ToolDropdown} from '../../../shell/toolbar/toolbar-kit';
import {MenuRows} from '../../../shell/menus/menu-rows';
import {OptionRow} from '../../../shell/menus/option-row';
import {Tooltip} from '../../../ui';
import {useCanEditCells, useCellEditing} from '../cell-state';
import {functionDescription, POP_UP, pushRecentFunction, useFormulaCatalogue} from './catalogue';

const AUTOSUM_FUNCTIONS = ['SUM', 'AVERAGE', 'MIN', 'MAX', 'COUNT'];

function AutoSumMenu({close}: {close: () => void}) {
  const engine = useEngine();
  const catalogue = useFormulaCatalogue();
  const {trans} = useTrans();
  const nodes: MenuNode[] = [
    ...AUTOSUM_FUNCTIONS.map(
      (name): MenuNode => ({
        type: 'custom',
        id: `autosum-${name}`,
        render: closeRow => {
          const fn = catalogue?.functions[name];
          return (
            <Tooltip label={functionDescription(fn, trans)} placement="right" delay={250} offset={10}>
              <OptionRow
                label={fn?.locale ?? name}
                dataValue={name}
                onSelect={() => {
                  closeRow();
                  pushRecentFunction(name);
                  void engine.client.call('asc_insertInCell', fn?.locale ?? name, POP_UP.func, true).catch(() => {});
                }}
              />
            </Tooltip>
          );
        },
      }),
    ),
    sep,
    cmd('formula.function-dialog', {label: message('More functions…'), icon: false}),
  ];
  return (
    <div className="min-w-[200px]">
      <MenuRows nodes={nodes} close={close} />
    </div>
  );
}

export function AutoSumTool() {
  const canEdit = useCanEditCells();
  const editing = useCellEditing();
  return (
    <>
      <ToolButton id="formula.autosum" />
      <ToolDropdown label={<Trans message="Functions" />} trigger={null} name="sheets-autosum" disabled={!canEdit || editing}>
        {close => <AutoSumMenu close={close} />}
      </ToolDropdown>
    </>
  );
}
