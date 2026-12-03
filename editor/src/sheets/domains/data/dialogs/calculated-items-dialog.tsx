import {useState} from 'react';
import clsx from 'clsx';
import {CopyIcon, DeleteIcon, EditIcon, PlusIcon} from '@drime-docs/icons';
import {message, type MessageDescriptor, Trans, useTrans} from '../../../../i18n';
import {Button, Dialog, DialogBody, DialogFooter, DialogHeader, IconButton, TextField, Tooltip, useDialogContext} from '../../../../ui';
import {useEngine} from '../../../../engine/engine-context';
import {openEngineDialog} from '../../../../shell/engine-dialog';

interface CalcItem {
  name: string;
  formula: string | null;
  ref: string;
}

export interface CalcSnapshot {
  field: string;
  error: string | null;
  items: CalcItem[];
}

const CALC_WARNINGS: Record<string, MessageDescriptor> = {
  PivotItemNameNotFound: message('An item name cannot be found. Check the spelling and that the item is in the pivot table.'),
  CalculatedItemInPageField: message('The item cannot be added or changed because this field is in the pivot table filters.'),
  NotUniqueFieldWithCalculated: message('With calculated items, a field cannot be used twice in Values, or in Values and another area at the same time.'),
  WrongDataFieldSubtotalForCalculatedItems: message('Averages, standard deviations and variances are not supported when a pivot table has calculated items.'),
  PivotFieldCustomSubtotalsWithCalculatedItems: message('Calculated items do not work with custom subtotals.'),
  Default: message('Calculated items cannot be changed from the active cell.'),
};

export const calcWarning = (code: string) => CALC_WARNINGS[code] ?? CALC_WARNINGS.Default;

const calculated = (snapshot: CalcSnapshot) => snapshot.items.filter(item => item.formula);

function nextName(items: CalcItem[], base: string) {
  let max = 0;
  items.forEach(item => {
    if (!item.name.startsWith(base)) return;
    const index = parseInt(item.name.slice(base.length), 10);
    if (!Number.isNaN(index) && index > max) max = index;
  });
  return `${base} ${max + 1}`;
}

interface ItemDialogProps {
  snapshot: CalcSnapshot;
  edit?: CalcItem;
}

export function CalculatedItemDialog({snapshot, edit}: ItemDialogProps) {
  const {close} = useDialogContext();
  const engine = useEngine();
  const {trans} = useTrans();
  const [name, setName] = useState(() => edit?.name ?? nextName(snapshot.items, trans(message('Item'))));
  const [formula, setFormula] = useState(edit?.formula ? `= ${edit.formula}` : '= 0');
  const [nameError, setNameError] = useState(false);
  const [formulaError, setFormulaError] = useState<MessageDescriptor | null>(null);

  const insert = (item: CalcItem) => {
    const bare = formula.trim().replace(/ /g, '');
    setFormula(`${bare === '=0' || bare === '=' || bare === '' ? '=' : formula} ${item.ref}`);
    setFormulaError(null);
  };

  const submit = async () => {
    if (!name.trim()) {
      setNameError(true);
      return;
    }
    const result = await engine.client.host<CalcSnapshot | {formulaError: string} | null>('cellPivotCalcChange', edit ? 'modify' : 'add', edit ? edit.name : name.trim(), formula);
    if (!result) return close();
    if ('formulaError' in result) {
      setFormulaError(calcWarning(result.formulaError));
      return;
    }
    close(result);
  };

  return (
    <Dialog size="w-[460px]">
      <DialogHeader>{edit ? <Trans message='Edit calculated item in ":field"' values={{field: snapshot.field}} /> : <Trans message='Insert calculated item in ":field"' values={{field: snapshot.field}} />}</DialogHeader>
      <DialogBody className="flex flex-col gap-12">
        <TextField
          autoFocus={!edit}
          label={<Trans message="Item name" />}
          value={name}
          disabled={!!edit}
          invalid={nameError}
          errorMessage={nameError ? <Trans message="This field is required." /> : undefined}
          onChange={event => {
            setNameError(false);
            setName(event.target.value);
          }}
        />
        <TextField
          autoFocus={!!edit}
          label={<Trans message="Formula" />}
          value={formula}
          invalid={!!formulaError}
          errorMessage={formulaError ? <Trans {...formulaError} /> : undefined}
          onChange={event => {
            setFormulaError(null);
            setFormula(event.target.value);
          }}
          onKeyDown={event => event.key === 'Enter' && void submit()}
        />
        <div className="flex flex-col gap-6">
          <span className="text-sm font-medium text-main">
            <Trans message="Items" />
          </span>
          <div className="docs-scrollbar flex max-h-[180px] flex-col overflow-y-auto rounded-xl border border-divider p-4">
            {snapshot.items.map(item => (
              <div key={item.name} className="group flex h-32 items-center gap-8 rounded-lg pl-8 pr-2 text-sm hover:bg-hover" onDoubleClick={() => insert(item)}>
                <span className="min-w-0 flex-auto truncate">{item.name}</span>
                <Tooltip label={<Trans message="Insert into formula" />}>
                  <IconButton size="2xs" aria-label={trans(message('Insert into formula'))} onClick={() => insert(item)}>
                    <PlusIcon size="xs" />
                  </IconButton>
                </Tooltip>
              </div>
            ))}
          </div>
        </div>
        <p className="text-sm text-muted">
          <Trans message="Calculated items do basic calculations between the items of one field." />
        </p>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" onClick={() => void submit()}>
          <Trans message="Save" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

export function CalculatedItemsDialog({initial, selected: first}: {initial: CalcSnapshot; selected?: string}) {
  const {close} = useDialogContext();
  const engine = useEngine();
  const {trans} = useTrans();
  const [snapshot, setSnapshot] = useState(initial);
  const [selected, setSelected] = useState<string | null>(first ?? calculated(initial)[0]?.name ?? null);
  const items = calculated(snapshot);
  const current = items.find(item => item.name === selected) ?? null;
  const locked = !!snapshot.error;

  const update = (next: CalcSnapshot | null, select: string | null) => {
    if (!next) return;
    setSnapshot(next);
    const list = calculated(next);
    setSelected(select && list.some(item => item.name === select) ? select : (list[list.length - 1]?.name ?? null));
  };

  const edit = async (item?: CalcItem) => {
    const next = await openEngineDialog<ItemDialogProps, CalcSnapshot>(engine, CalculatedItemDialog, {snapshot, edit: item});
    if (next) update(next, item ? item.name : null);
  };

  const duplicate = async () => {
    if (!current) return;
    const next = await engine.client.host<CalcSnapshot | {formulaError: string} | null>('cellPivotCalcChange', 'add', current.name, `=${current.formula}`);
    if (next && 'items' in next) update(next, null);
  };

  const remove = async () => {
    if (!current) return;
    const index = items.indexOf(current);
    const next = await engine.client.host<CalcSnapshot | null>('cellPivotCalcChange', 'remove', current.name);
    if (!next) return;
    const list = calculated(next);
    update(next, list[Math.min(index, list.length - 1)]?.name ?? null);
  };

  return (
    <Dialog size="w-[560px]">
      <DialogHeader>
        <Trans message='Calculated items in ":field"' values={{field: snapshot.field}} />
      </DialogHeader>
      <DialogBody className="flex min-h-[340px] flex-col gap-10">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="xs" startIcon={<PlusIcon size="xs" />} disabled={locked} onClick={() => void edit()}>
            <Trans message="New" />
          </Button>
          <Tooltip label={<Trans message="Duplicate" />}>
            <IconButton size="xs" aria-label={trans(message('Duplicate'))} disabled={locked || !current} onClick={() => void duplicate()}>
              <CopyIcon size="sm" />
            </IconButton>
          </Tooltip>
          <Tooltip label={<Trans message="Edit" />}>
            <IconButton size="xs" aria-label={trans(message('Edit'))} disabled={locked || !current} onClick={() => current && void edit(current)}>
              <EditIcon size="sm" />
            </IconButton>
          </Tooltip>
          <Tooltip label={<Trans message="Delete" />}>
            <IconButton size="xs" aria-label={trans(message('Delete'))} disabled={locked || !current} onClick={() => void remove()}>
              <DeleteIcon size="sm" />
            </IconButton>
          </Tooltip>
        </div>
        <div className="docs-scrollbar flex min-h-0 flex-auto flex-col overflow-y-auto rounded-xl border border-divider p-4" aria-disabled={locked || undefined}>
          <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-10 px-8 py-6 text-xs font-medium text-muted">
            <span>
              <Trans message="Item name" />
            </span>
            <span>
              <Trans message="Formula" />
            </span>
          </div>
          {items.length ? (
            items.map(item => (
              <button
                key={item.name}
                type="button"
                disabled={locked}
                className={clsx('grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-center gap-10 rounded-lg px-8 py-6 text-left text-sm', item.name === selected ? 'bg-selected' : 'hover:bg-hover')}
                onClick={() => setSelected(item.name)}
                onDoubleClick={() => void edit(item)}
              >
                <span className="truncate">{item.name}</span>
                <span className="truncate font-mono text-[13px] text-muted">= {item.formula}</span>
              </button>
            ))
          ) : (
            <span className="px-8 py-6 text-sm text-muted">
              <Trans message="No calculated items yet." />
            </span>
          )}
        </div>
        {locked && (
          <p role="alert" className="rounded-xl bg-danger/8 px-12 py-10 text-sm text-danger">
            <Trans {...calcWarning(snapshot.error!)} />
          </p>
        )}
      </DialogBody>
      <DialogFooter>
        <Button variant="flat" color="primary" onClick={() => close(true)}>
          <Trans message="Done" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
