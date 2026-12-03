import {FunctionIcon, NamedRangeIcon, PasteTextIcon, RefreshLineIcon, SettingsIcon, ShowIcon, TableFormulaIcon} from '@drime-docs/icons';
import {message} from '../../../i18n';
import {cmd, type MenuNode, type OfficeCommand, sep} from '../../../commands/command';
import {useEditorMode} from '../../../commands/command-context';
import {useEngineValue} from '../../../engine/engine-context';
import {deferred, lazyComponent, lazyModule} from '../../../shell/deferred';
import type {SheetsDomain} from '../domain';
import {useCanEditCells, useCanEditGrid, useCellEditing} from '../cell-state';
import {AutoSumTool} from './autosum';
import {type FormulaCatalogue, POP_UP, pushRecentFunction} from './catalogue';
import {FunctionPicker} from './formula-bar';
import {RemoveArrowsIcon, ShowFormulasIcon, TracePrecedentsIcon, TraceDependentsIcon} from './icons';
import {RangeBar} from './range-picker';
import {FormulaPopups, FormulaRuntime, functionDialogs} from './runtime';

export {FormulaBar} from './formula-bar';

const CALCULATE = {sheet: 2, all: 4} as const;
const REMOVE_ARROWS = {all: 0, precedents: 1, dependents: 2} as const;

const calculationDialog = lazyModule(() => import('./calculation-dialog'));
const namedRanges = lazyModule(() => import('./named-ranges'));
const WatchPanel = lazyComponent(() => import('./watch-panel').then(module => module.WatchPanel));
const FunctionMenuContent = deferred(() => import('./function-list').then(module => module.FunctionMenuContent), () => <div className="h-[360px] w-[240px]" />);

function localeName(catalogue: unknown, name: string) {
  return (catalogue as FormulaCatalogue | undefined)?.functions[name]?.locale ?? name;
}

const COMMANDS: OfficeCommand[] = [
  {
    id: 'formula.function-dialog',
    label: message('Insert function'),
    icon: <FunctionIcon size="sm" />,
    shortcut: {key: 'F3', shift: true},
    edits: true,
    upstream: 'CellEditor.onInsertFunction',
    useCommandState: () => ({enabled: useCanEditCells()}),
    run: ({call}) => void call('asc_startWizard'),
  },
  {
    id: 'formula.autosum',
    label: message('AutoSum'),
    icon: <TableFormulaIcon size="sm" />,
    shortcut: {key: '=', alt: true},
    edits: true,
    upstream: 'Toolbar.onInsertFormulaMenu',
    useCommandState: () => ({enabled: useCanEditGrid()}),
    run: ({call, engine}, name: string) => {
      const origin = name || 'SUM';
      pushRecentFunction(origin);
      void call('asc_insertInCell', localeName(engine.store.get('cell:formulas')?.[0], origin), POP_UP.func, true);
    },
  },
  {
    id: 'formula.named-ranges',
    label: message('Named ranges'),
    icon: <NamedRangeIcon size="sm" />,
    edits: true,
    upstream: 'CellEditor.onNamedRangesMenu',
    useCommandState: () => ({enabled: useCanEditGrid()}),
    run: async ({engine}) => void (await namedRanges()).runNameManager(engine),
  },
  {
    id: 'formula.define-name',
    label: message('Define name'),
    icon: <NamedRangeIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onNamedRangeMenu',
    useCommandState: () => ({enabled: useCanEditGrid()}),
    run: async ({engine}) => void (await namedRanges()).runNameEditor(engine),
  },
  {
    id: 'formula.paste-name',
    label: message('Paste name'),
    icon: <PasteTextIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onNamedRangeMenu',
    useCommandState: () => ({enabled: useCanEditCells()}),
    run: async ({engine}) => void (await namedRanges()).runPasteName(engine),
  },
  {
    id: 'formula.trace-precedents',
    label: message('Trace precedents'),
    icon: <TracePrecedentsIcon size="sm" />,
    upstream: 'FormulaDialog.onPrecedents',
    useCommandState: () => ({enabled: useCanEditGrid()}),
    run: ({call}) => void call('asc_TracePrecedents'),
  },
  {
    id: 'formula.trace-dependents',
    label: message('Trace dependents'),
    icon: <TraceDependentsIcon size="sm" />,
    upstream: 'FormulaDialog.onDependents',
    useCommandState: () => ({enabled: useCanEditGrid()}),
    run: ({call}) => void call('asc_TraceDependents'),
  },
  {
    id: 'formula.remove-arrows',
    label: message('Remove arrows'),
    icon: <RemoveArrowsIcon size="sm" />,
    upstream: 'FormulaDialog.onRemArrows',
    useCommandState: () => ({enabled: useCanEditGrid()}),
    run: ({call}, type: number) => void call('asc_RemoveTraceArrows', type ?? REMOVE_ARROWS.all),
  },
  {
    id: 'formula.watch-window',
    label: message('Watch window'),
    icon: <ShowIcon size="sm" />,
    upstream: 'FormulaDialog.onWatch',
    useCommandState: () => ({enabled: !useCellEditing()}),
    run: ({open}) => open('panel:formula-watch'),
  },
  {
    id: 'formula.show-formulas',
    label: message('Formulas'),
    icon: <ShowFormulasIcon size="sm" />,
    shortcut: {key: '`', mod: true},
    upstream: 'FormulaDialog.onShowFormula',
    useCommandState: () => ({
      enabled: !useCellEditing(),
      checked: useEngineValue('cell:formula-view', args => !!(args[0] as {showFormulas?: boolean})?.showFormulas, false),
    }),
    run: ({call, engine}) => {
      const shown = !!(engine.store.get('cell:formula-view')?.[0] as {showFormulas?: boolean})?.showFormulas;
      void call('asc_setShowFormulas', !shown);
    },
  },
  {
    id: 'formula.calculate-sheet',
    label: message('Calculate sheet'),
    icon: <RefreshLineIcon size="sm" />,
    shortcut: {key: 'F9', shift: true},
    edits: true,
    upstream: 'FormulaDialog.onCalculate',
    useCommandState: () => ({enabled: useEditorMode() !== 'view'}),
    run: ({call}) => void call('asc_calculate', CALCULATE.sheet),
  },
  {
    id: 'formula.calculation-settings',
    label: message('Calculation settings'),
    icon: <SettingsIcon size="sm" />,
    edits: true,
    upstream: 'FileMenuPanels.MainSettingsGeneral',
    run: async ({engine}) => void (await calculationDialog()).runCalculationSettings(engine),
  },
];

const FUNCTION_MENU: MenuNode = {
  type: 'submenu',
  id: 'insert.function',
  label: message('Function'),
  icon: <FunctionIcon size="sm" />,
  edits: true,
  useEnabled: useCanEditCells,
  items: [{type: 'custom', id: 'formula-function-menu', render: close => <FunctionMenuContent close={close} />}],
};

const AUDITING_MENU: MenuNode = {
  type: 'submenu',
  id: 'formula.auditing',
  label: message('Formulas'),
  icon: <FunctionIcon size="sm" />,
  items: [
    cmd('formula.trace-precedents'),
    cmd('formula.trace-dependents'),
    {
      type: 'submenu',
      id: 'formula.remove-arrows-menu',
      label: message('Remove arrows'),
      icon: <RemoveArrowsIcon size="sm" />,
      useEnabled: useCanEditGrid,
      items: [
        cmd('formula.remove-arrows', {value: REMOVE_ARROWS.all, label: message('All arrows')}),
        cmd('formula.remove-arrows', {value: REMOVE_ARROWS.precedents, label: message('Precedent arrows')}),
        cmd('formula.remove-arrows', {value: REMOVE_ARROWS.dependents, label: message('Dependent arrows')}),
      ],
    },
    sep,
    cmd('formula.watch-window'),
    sep,
    cmd('data.recalculate', {label: message('Calculate workbook')}),
    cmd('formula.calculate-sheet'),
    cmd('formula.calculation-settings'),
  ],
};

export const formulaDomain: SheetsDomain = {
  commands: COMMANDS,
  subscriptions: [
    {name: 'asc_onSelectionNameChanged', coalesce: true},
    {name: 'asc_onEditCell', coalesce: true},
  ],
  menus: {
    insert: [FUNCTION_MENU],
    data: [AUDITING_MENU],
  },
  tools: {'insert.sum': AutoSumTool},
  panels: {'formula-watch': WatchPanel},
  runtime: FormulaRuntime,
  preload: () => [calculationDialog, namedRanges, functionDialogs, WatchPanel, FunctionMenuContent, FunctionPicker, FormulaPopups, RangeBar].forEach(part => part.preload()),
};
