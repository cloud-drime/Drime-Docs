import {useEffect, useState} from 'react';
import clsx from 'clsx';
import {DeleteIcon, EditIcon, LockIcon, PlusIcon} from '@drime-docs/icons';
import {message, type MessageDescriptor, Trans, useTrans} from '../../../../i18n';
import {Button, Checkbox, Dialog, DialogBody, DialogFooter, DialogHeader, IconButton, TextField, Tooltip, useDialogContext} from '../../../../ui';
import {useEngine} from '../../../../engine/engine-context';
import {openEngineDialog} from '../../../../shell/engine-dialog';

export type SheetFlag =
  | 'SelectLockedCells'
  | 'SelectUnlockedCells'
  | 'FormatCells'
  | 'FormatColumns'
  | 'FormatRows'
  | 'InsertColumns'
  | 'InsertRows'
  | 'InsertHyperlinks'
  | 'DeleteColumns'
  | 'DeleteRows'
  | 'Sort'
  | 'AutoFilter'
  | 'PivotTables'
  | 'Objects'
  | 'Scenarios';

const FLAGS: [SheetFlag, MessageDescriptor][] = [
  ['SelectLockedCells', message('Select locked cells')],
  ['SelectUnlockedCells', message('Select unlocked cells')],
  ['FormatCells', message('Format cells')],
  ['FormatColumns', message('Format columns')],
  ['FormatRows', message('Format rows')],
  ['InsertColumns', message('Insert columns')],
  ['InsertRows', message('Insert rows')],
  ['InsertHyperlinks', message('Insert links')],
  ['DeleteColumns', message('Delete columns')],
  ['DeleteRows', message('Delete rows')],
  ['Sort', message('Sort')],
  ['AutoFilter', message('Use filters')],
  ['PivotTables', message('Use pivot tables and pivot charts')],
  ['Objects', message('Edit objects')],
  ['Scenarios', message('Edit scenarios')],
];

export function ProtectSheetDialog({allowed: initial}: {allowed: Record<SheetFlag, boolean>}) {
  const {close} = useDialogContext();
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [allowed, setAllowed] = useState(initial);
  const mismatch = !!again && again !== password;

  const toggle = (flag: SheetFlag, on: boolean) => {
    setAllowed(current => {
      const next = {...current, [flag]: on};
      if (flag === 'SelectLockedCells' && on) next.SelectUnlockedCells = true;
      if (flag === 'SelectUnlockedCells' && !on) next.SelectLockedCells = false;
      return next;
    });
  };

  return (
    <Dialog size="w-[560px]">
      <DialogHeader>
        <Trans message="Protect sheet" />
      </DialogHeader>
      <DialogBody className="flex flex-col gap-14">
        <p className="text-sm text-muted">
          <Trans message="Locked cells cannot be changed while the sheet is protected. Unlock the cells people may edit before protecting." />
        </p>
        <div className="grid grid-cols-2 gap-10">
          <TextField type="password" autoComplete="new-password" autoFocus label={<Trans message="Password" />} description={<Trans message="Optional" />} maxLength={255} value={password} onChange={event => setPassword(event.target.value)} />
          <TextField
            type="password"
            autoComplete="new-password"
            label={<Trans message="Repeat the password" />}
            maxLength={255}
            disabled={!password}
            value={again}
            invalid={mismatch}
            errorMessage={mismatch ? <Trans message="The passwords do not match." /> : undefined}
            onChange={event => setAgain(event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-6">
          <span className="text-sm font-medium">
            <Trans message="Everyone may" />
          </span>
          <div className="grid grid-cols-2 gap-x-16 gap-y-8">
            {FLAGS.map(([flag, label]) => (
              <Checkbox key={flag} checked={allowed[flag]} onChange={event => toggle(flag, event.target.checked)}>
                <Trans {...label} />
              </Checkbox>
            ))}
          </div>
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" disabled={!!password && again !== password} onClick={() => close({password, allowed})}>
          <Trans message="Protect" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

interface ProtectedRange {
  key: number | null;
  name: string;
  ref: string;
  hasPassword: boolean;
  locked?: boolean;
  password?: string;
}

function RangeDialog({initial, names}: {initial?: ProtectedRange; names: string[]}) {
  const {close} = useDialogContext();
  const engine = useEngine();
  const [name, setName] = useState(initial?.name ?? '');
  const [ref, setRef] = useState(initial?.ref ?? '');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{name?: MessageDescriptor; ref?: MessageDescriptor}>({});

  useEffect(() => {
    if (!initial) void engine.client.host<string>('cellActiveRange').then(setRef);
  }, [engine, initial]);

  const submit = async () => {
    const next: typeof errors = {};
    if (!name.trim()) next.name = message('This field is required.');
    else if (name !== initial?.name) {
      const reason = names.includes(name.trim()) ? 'Existed' : await engine.client.host<string>('cellCheckRangeName', name.trim());
      if (reason === 'Existed') next.name = message('This name is already used.');
      else if (reason !== 'OK') next.name = message('This name is not valid.');
    }
    if (!ref.trim()) next.ref = message('This field is required.');
    else if ((await engine.client.host<string>('cellValidateRange', 'ConditionalFormattingRule', ref, true)) === 'DataRangeError') next.ref = message('The range is not valid.');
    setErrors(next);
    if (next.name || next.ref) return;
    close({key: initial?.key ?? null, name: name.trim(), ref: ref.trim(), hasPassword: !!password || !!initial?.hasPassword, password: password || undefined});
  };

  return (
    <Dialog size="w-[440px]">
      <DialogHeader>{initial ? <Trans message="Edit range" /> : <Trans message="New range" />}</DialogHeader>
      <DialogBody className="flex flex-col gap-12">
        <TextField autoFocus label={<Trans message="Name" />} value={name} invalid={!!errors.name} errorMessage={errors.name ? <Trans {...errors.name} /> : undefined} onChange={event => setName(event.target.value)} />
        <TextField label={<Trans message="Range" />} placeholder="A1:B10" value={ref} invalid={!!errors.ref} errorMessage={errors.ref ? <Trans {...errors.ref} /> : undefined} onChange={event => setRef(event.target.value)} />
        <TextField
          type="password"
          autoComplete="new-password"
          label={<Trans message="Password" />}
          description={initial?.hasPassword ? <Trans message="Leave empty to keep the current password." /> : <Trans message="Optional" />}
          value={password}
          onChange={event => setPassword(event.target.value)}
        />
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

export function ProtectedRangesDialog() {
  const {close} = useDialogContext();
  const engine = useEngine();
  const {trans} = useTrans();
  const [ranges, setRanges] = useState<ProtectedRange[] | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [changed, setChanged] = useState<ProtectedRange[]>([]);
  const [removed, setRemoved] = useState<number[]>([]);

  useEffect(() => {
    void engine.client.host<ProtectedRange[]>('cellProtectedRanges').then(setRanges);
  }, [engine]);

  const list = ranges ?? [];

  const edit = async (index?: number) => {
    const current = index === undefined ? undefined : list[index];
    const result = await openEngineDialog<{initial?: ProtectedRange; names: string[]}, ProtectedRange>(engine, RangeDialog, {
      initial: current,
      names: list.filter((_, i) => i !== index).map(range => range.name),
    });
    if (!result) return;
    if (index === undefined) {
      setRanges([...list, result]);
      setChanged([...changed, result]);
    } else {
      setRanges(list.map((range, i) => (i === index ? result : range)));
      setChanged([...changed.filter(item => item !== current), result]);
    }
  };

  const remove = (index: number) => {
    const range = list[index];
    if (range.key !== null) setRemoved([...removed, range.key]);
    setChanged(changed.filter(item => item !== range));
    setRanges(list.filter((_, i) => i !== index));
    setSelected(null);
  };

  const save = async () => {
    await engine.client.host('cellSaveProtectedRanges', changed.map(({key, name, ref, password}) => ({key, name, ref, password})), removed);
    close(true);
  };

  return (
    <Dialog size="w-[560px]">
      <DialogHeader>
        <Trans message="Ranges people may edit" />
      </DialogHeader>
      <DialogBody className="flex min-h-[360px] flex-col gap-10">
        <p className="text-sm text-muted">
          <Trans message="When the sheet is protected, these ranges stay editable. A range with a password asks for it before the first change." />
        </p>
        <div className="flex items-center gap-4">
          <Button variant="outline" size="xs" startIcon={<PlusIcon size="xs" />} onClick={() => void edit()}>
            <Trans message="New range" />
          </Button>
          <Tooltip label={<Trans message="Edit" />}>
            <IconButton size="xs" aria-label={trans(message('Edit'))} disabled={selected === null || !!list[selected]?.locked} onClick={() => selected !== null && void edit(selected)}>
              <EditIcon size="sm" />
            </IconButton>
          </Tooltip>
          <Tooltip label={<Trans message="Delete" />}>
            <IconButton size="xs" aria-label={trans(message('Delete'))} disabled={selected === null || !!list[selected]?.locked} onClick={() => selected !== null && remove(selected)}>
              <DeleteIcon size="sm" />
            </IconButton>
          </Tooltip>
        </div>
        <div className="docs-scrollbar flex min-h-0 flex-auto flex-col overflow-y-auto rounded-xl border border-divider p-4">
          {list.length ? (
            list.map((range, index) => (
              <button
                key={`${range.key}-${range.name}-${index}`}
                type="button"
                className={clsx('grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_20px] items-center gap-10 rounded-lg px-8 py-6 text-left text-sm', index === selected ? 'bg-selected' : 'hover:bg-hover')}
                onClick={() => setSelected(index)}
                onDoubleClick={() => !range.locked && void edit(index)}
              >
                <span className="truncate">{range.name}</span>
                <span className="truncate text-muted">{range.ref}</span>
                {range.hasPassword && <LockIcon size="xs" className="text-muted" />}
              </button>
            ))
          ) : (
            <span className="px-8 py-6 text-sm text-muted">{ranges ? <Trans message="No ranges yet." /> : null}</span>
          )}
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" disabled={!changed.length && !removed.length} onClick={() => void save()}>
          <Trans message="Save" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
