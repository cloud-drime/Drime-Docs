import {useCallback, useMemo, useState} from 'react';
import clsx from 'clsx';
import {LockIcon} from '@drime-docs/icons';
import {message, type MessageDescriptor, Trans, useTrans} from '../../../i18n';
import {
  Button,
  ConfirmationDialog,
  Dialog,
  DialogBody,
  DialogFooter,
  DialogHeader,
  IconButton,
  Option,
  type PrimitiveValue,
  Select,
  TextField,
  Tooltip,
  useDialogContext,
} from '../../../ui';
import {useEngine, type EngineHandle} from '../../../engine/engine-context';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {POP_UP} from './catalogue';
import {type DefinedName, useDefinedNames} from './defined-names';
import {RangeSelectIcon} from './icons';
import {pickRange, SELECTION_DIALOG} from './range-picker';

interface Sheet {
  index: number;
  name: string;
  hidden: boolean;
}

const NAME_TYPE = {none: 0, table: 1, slicer: 2} as const;
const REASON = {wrong: -1, locked: -2, existed: -3, managerLocked: -4, reserved: -5} as const;
const WORKBOOK = -1;

async function visibleSheets(engine: EngineHandle): Promise<Sheet[]> {
  const state = await engine.client.host<{sheets: Sheet[]}>('cellSheets').catch(() => null);
  return (state?.sheets ?? []).filter(sheet => !sheet.hidden);
}

function scopeName(item: DefinedName, sheets: Sheet[], workbook: string) {
  return item.scope === null ? workbook : (sheets.find(sheet => sheet.index === item.scope)?.name ?? '');
}

type ManagerResult = {action: 'new'} | {action: 'edit' | 'delete'; item: DefinedName};

const FILTERS: {id: string; label: MessageDescriptor; test: (item: DefinedName) => boolean}[] = [
  {id: 'all', label: message('All'), test: () => true},
  {id: 'defined', label: message('Defined names'), test: item => item.type !== NAME_TYPE.table},
  {id: 'tables', label: message('Table names'), test: item => item.type === NAME_TYPE.table},
  {id: 'sheet', label: message('Names scoped to sheet'), test: item => item.scope !== null},
  {id: 'workbook', label: message('Names scoped to workbook'), test: item => item.scope === null},
];

function NameManagerDialog({sheets, selected: initial}: {sheets: Sheet[]; selected?: string}) {
  const {close} = useDialogContext<ManagerResult>();
  const {trans} = useTrans();
  const names = useDefinedNames('all');
  const [filter, setFilter] = useState('all');
  const [selected, setSelected] = useState<string | undefined>(initial);
  const visible = useMemo(() => names.filter(FILTERS.find(item => item.id === filter)!.test), [names, filter]);
  const key = (item: DefinedName) => `${item.name}|${item.scope ?? ''}`;
  const current = visible.find(item => key(item) === selected) ?? visible[0];
  const workbook = trans(message('Workbook'));

  return (
    <Dialog size="lg">
      <DialogHeader>
        <Trans message="Named ranges" />
      </DialogHeader>
      <DialogBody>
        <div className="mb-12 flex items-end gap-10">
          <Select
            label={<Trans message="Filter" />}
            className="w-[240px]"
            selectedValue={filter}
            onSelectionChange={(value: PrimitiveValue) => setFilter(String(value))}
          >
            {FILTERS.map(item => (
              <Option key={item.id} value={item.id}>
                <Trans {...item.label} />
              </Option>
            ))}
          </Select>
          <Button className="ml-auto" variant="outline" onClick={() => close({action: 'new'})}>
            <Trans message="New name" />
          </Button>
        </div>
        <div className="grid grid-cols-[minmax(0,1.1fr)_minmax(0,1.4fr)_minmax(0,0.9fr)] gap-x-12 px-12 pb-6 text-xs text-muted">
          <span>
            <Trans message="Name" />
          </span>
          <span>
            <Trans message="Data range" />
          </span>
          <span>
            <Trans message="Scope" />
          </span>
        </div>
        <div role="listbox" aria-label={trans(message('Named ranges'))} className="docs-scrollbar h-[260px] overflow-y-auto rounded-xl bg-alt p-4">
          {visible.length === 0 && (
            <div className="flex h-full items-center justify-center px-24 text-center text-sm text-muted">
              {names.length ? <Trans message="No named range matches this filter." /> : <Trans message="No named ranges yet. Create one and it appears here." />}
            </div>
          )}
          {visible.map(item => (
            <button
              key={key(item)}
              type="button"
              role="option"
              aria-selected={current === item}
              className={clsx(
                'grid h-36 w-full grid-cols-[minmax(0,1.1fr)_minmax(0,1.4fr)_minmax(0,0.9fr)] items-center gap-x-12 rounded-[10px] px-8 text-left text-sm outline-none',
                current === item ? 'bg-selected' : 'hover:bg-hover',
              )}
              onClick={() => setSelected(key(item))}
              onDoubleClick={() => !item.locked && close({action: 'edit', item})}
            >
              <span className="flex min-w-0 items-center gap-6">
                <span className="truncate font-medium">{item.name}</span>
                {item.locked && (
                  <Tooltip label={<Trans message="Someone else is editing this name." />}>
                    <span className="flex text-muted">
                      <LockIcon size="xs" />
                    </span>
                  </Tooltip>
                )}
              </span>
              <span className="truncate text-muted">{item.ref}</span>
              <span className="truncate text-muted">{scopeName(item, sheets, workbook)}</span>
            </button>
          ))}
        </div>
      </DialogBody>
      <DialogFooter
        startAction={
          <div className="flex items-center gap-6">
            <Button variant="outline" disabled={!current || current.locked} onClick={() => current && close({action: 'edit', item: current})}>
              <Trans message="Edit" />
            </Button>
            <Button variant="outline" disabled={!current || current.locked} onClick={() => current && close({action: 'delete', item: current})}>
              <Trans message="Delete" />
            </Button>
          </div>
        }
      >
        <Button variant="flat" color="primary" onClick={() => close()}>
          <Trans message="Close" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

interface EditorState {
  name: string;
  scope: number;
  ref: string;
}

type EditorResult = {pick: EditorState} | {save: EditorState};

function NameEditDialog({item, sheets, state: initial}: {item?: DefinedName; sheets: Sheet[]; state: EditorState}) {
  const {close} = useDialogContext<EditorResult>();
  const engine = useEngine();
  const {trans} = useTrans();
  const [state, setState] = useState(initial);
  const [nameError, setNameError] = useState<MessageDescriptor | null>(null);
  const [rangeError, setRangeError] = useState<MessageDescriptor | null>(null);
  const editing = !!item;
  const fixedRange = editing && item.type !== NAME_TYPE.none;

  const submit = async () => {
    const name = state.name.trim();
    const ref = state.ref.trim();
    let nameProblem: MessageDescriptor | null = null;
    if (!name) nameProblem = message('This field is required.');
    else {
      const check = await engine.client.host<{ok: boolean; reason: number}>('cellCheckName', name, state.scope === WORKBOOK ? null : state.scope);
      if (!check.ok) {
        const same = editing && item.name.toLowerCase() === name.toLowerCase();
        if (check.reason === REASON.locked) nameProblem = message('Someone else is editing this name.');
        else if (check.reason === REASON.existed) nameProblem = same ? null : message('A named range with this name already exists.');
        else if (check.reason === REASON.reserved) nameProblem = editing && !same ? message('This name is already used in formulas. Choose another one.') : null;
        else if (check.reason === REASON.managerLocked) nameProblem = message('Someone else is editing named ranges. Try again in a moment.');
        else nameProblem = message('Names start with a letter or an underscore and contain no spaces.');
      }
    }
    let rangeProblem: MessageDescriptor | null = null;
    if (!fixedRange) {
      if (!ref) rangeProblem = message('This field is required.');
      else if (!(editing && item.ref.toLowerCase() === ref.toLowerCase())) {
        const valid = await engine.client.host<boolean>('cellCheckRange', ref, SELECTION_DIALOG.chart);
        if (!valid) rangeProblem = message('The range is not valid.');
      }
    }
    setNameError(nameProblem);
    setRangeError(rangeProblem);
    if (!nameProblem && !rangeProblem) close({save: {...state, name, ref}});
  };

  return (
    <Dialog size="md">
      <DialogHeader>{editing ? <Trans message="Edit name" /> : <Trans message="New name" />}</DialogHeader>
      <DialogBody>
        <form
          className="flex flex-col gap-14"
          onSubmit={event => {
            event.preventDefault();
            void submit();
          }}
        >
          <TextField
            label={<Trans message="Name" />}
            autoFocus
            value={state.name}
            invalid={!!nameError}
            errorMessage={nameError && <Trans {...nameError} />}
            onChange={event => {
              setNameError(null);
              setState({...state, name: event.target.value});
            }}
          />
          <Select
            label={<Trans message="Scope" />}
            disabled={editing}
            selectedValue={state.scope}
            onSelectionChange={(value: PrimitiveValue) => setState({...state, scope: Number(value)})}
          >
            {[{index: WORKBOOK, name: trans(message('Workbook'))}, ...sheets].map(sheet => (
              <Option key={sheet.index} value={sheet.index}>
                {sheet.name}
              </Option>
            ))}
          </Select>
          <TextField
            label={<Trans message="Data range" />}
            value={state.ref}
            disabled={fixedRange}
            spellCheck={false}
            invalid={!!rangeError}
            errorMessage={rangeError && <Trans {...rangeError} />}
            onChange={event => {
              setRangeError(null);
              setState({...state, ref: event.target.value});
            }}
            endAdornment={
              !fixedRange && (
                <Tooltip label={<Trans message="Select data" />}>
                  <IconButton size="xs" aria-label={trans(message('Select data'))} onClick={() => close({pick: state})}>
                    <RangeSelectIcon />
                  </IconButton>
                </Tooltip>
              )
            }
          />
          <button type="submit" hidden />
        </form>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" onClick={() => void submit()}>
          <Trans message="OK" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

export async function runNameEditor(engine: EngineHandle, item?: DefinedName): Promise<string | undefined> {
  const sheets = await visibleSheets(engine);
  let state: EditorState;
  if (item) state = {name: item.name, scope: item.scope ?? WORKBOOK, ref: item.ref};
  else {
    const fallback = await engine.client.host<DefinedName | null>('cellDefaultName').catch(() => null);
    state = {name: fallback?.name ?? '', scope: WORKBOOK, ref: fallback?.ref ?? ''};
  }
  for (;;) {
    const result = await openEngineDialog<{item?: DefinedName; sheets: Sheet[]; state: EditorState}, EditorResult>(engine, NameEditDialog, {item, sheets, state});
    if (!result) return undefined;
    if ('pick' in result) {
      state = result.pick;
      const picked = await pickRange({type: SELECTION_DIALOG.chart, value: state.ref, title: message('Select data range')});
      if (picked !== null) state = {...state, ref: picked};
      continue;
    }
    const value = {name: result.save.name, ref: result.save.ref, scope: result.save.scope === WORKBOOK ? null : result.save.scope, type: item?.type ?? NAME_TYPE.none};
    await engine.client.host('cellSaveName', value, item ?? null).catch(() => {});
    return `${value.name}|${value.scope ?? ''}`;
  }
}

export async function runNameManager(engine: EngineHandle) {
  const sheets = await visibleSheets(engine);
  let selected: string | undefined;
  for (;;) {
    const result = await openEngineDialog<{sheets: Sheet[]; selected?: string}, ManagerResult>(engine, NameManagerDialog, {sheets, selected});
    if (!result) return;
    if (result.action === 'new') selected = (await runNameEditor(engine)) ?? selected;
    else if (result.action === 'edit') selected = (await runNameEditor(engine, result.item)) ?? selected;
    else {
      const confirmed = await openEngineDialog(engine, ConfirmationDialog, {
        title: <Trans message="Delete named range" />,
        body: <Trans message="Delete the name :name? Formulas that use it will show an error." values={{name: result.item.name}} />,
        confirm: <Trans message="Delete" />,
        isDanger: true,
      });
      if (confirmed) await engine.client.host('cellDeleteName', result.item).catch(() => {});
    }
  }
}

function PasteNameDialog() {
  const {close} = useDialogContext<DefinedName>();
  const names = useDefinedNames('sheet');
  const [selected, setSelected] = useState(0);
  const pick = useCallback((item: DefinedName | undefined) => item && close(item), [close]);
  return (
    <Dialog size="sm">
      <DialogHeader>
        <Trans message="Paste name" />
      </DialogHeader>
      <DialogBody>
        <div role="listbox" className="docs-scrollbar h-[220px] overflow-y-auto rounded-xl bg-alt p-4">
          {names.length === 0 && (
            <div className="flex h-full items-center justify-center px-16 text-center text-sm text-muted">
              <Trans message="No named ranges yet. Create one and it appears here." />
            </div>
          )}
          {names.map((item, index) => (
            <button
              key={`${item.name}|${item.scope ?? ''}`}
              type="button"
              role="option"
              aria-selected={index === selected}
              className={clsx('flex h-36 w-full items-center gap-10 rounded-[10px] px-8 text-left text-sm outline-none', index === selected ? 'bg-selected' : 'hover:bg-hover')}
              onClick={() => setSelected(index)}
              onDoubleClick={() => pick(item)}
            >
              <span className="truncate font-medium">{item.name}</span>
              <span className="ml-auto truncate text-xs text-muted">{item.ref}</span>
            </button>
          ))}
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" disabled={!names[selected]} onClick={() => pick(names[selected])}>
          <Trans message="Paste" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

export async function runPasteName(engine: EngineHandle) {
  const item = await openEngineDialog<object, DefinedName>(engine, PasteNameDialog, {});
  if (item) void engine.client.call('asc_insertInCell', item.name, item.type === NAME_TYPE.table ? POP_UP.table : POP_UP.range, false).catch(() => {});
}
