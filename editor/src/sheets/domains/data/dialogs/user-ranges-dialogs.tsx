import {type MouseEvent, type ReactNode, useCallback, useEffect, useMemo, useState} from 'react';
import clsx from 'clsx';
import {CloseIcon, DeleteIcon, EditIcon, LockIcon, PlusIcon, TwoUsersIcon} from '@drime-docs/icons';
import {message, type MessageDescriptor, Trans, useTrans} from '../../../../i18n';
import {
  Avatar,
  Button,
  ComboBox,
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
} from '../../../../ui';
import {useEngine, useEngineValue} from '../../../../engine/engine-context';
import type {DocsUser} from '../../../../host';
import {openEngineDialog} from '../../../../shell/engine-dialog';
import {useSheetList} from '../../tabs/sheet-state';

const ACCESS = {none: 0, view: 1, edit: 2} as const;

interface RangeUser {
  id: string;
  name: string;
  type: number;
}

interface UserRange {
  id: string;
  name: string;
  ref: string;
  type: number;
  users: RangeUser[];
  access: number;
  lockedBy: string | null;
}

interface Self {
  id: string;
  name: string;
  anonymous: boolean;
}

interface UserRangesState {
  self: Self;
  locked: boolean;
  ranges: UserRange[];
}

interface RangeDraft {
  name: string;
  ref: string;
  type: number;
  users: RangeUser[];
}

const ACCESS_LABEL: Record<number, MessageDescriptor> = {
  [ACCESS.none]: message('No access'),
  [ACCESS.view]: message('Can view'),
  [ACCESS.edit]: message('Can edit'),
};

const ALL_SHEETS = '__all__';

const plainRef = (ref: string) => ref.replace(/^=/, '');

function usePeople() {
  const engine = useEngine();
  const [people, setPeople] = useState<DocsUser[] | null>(null);
  useEffect(() => {
    let live = true;
    engine.host.users.mentionable(engine.fileId).then(
      list => live && setPeople(list),
      () => live && setPeople([]),
    );
    return () => {
      live = false;
    };
  }, [engine]);
  return people;
}

function PersonRow({name, email, avatar, you, children}: {name: string; email?: string | null; avatar?: string | null; you?: boolean; children: ReactNode}) {
  return (
    <div className="flex min-h-48 items-center gap-10 rounded-lg px-8 py-4">
      <Avatar size="sm" src={avatar} fallback="initials" label={name} email={email ?? undefined} className="flex-shrink-0" />
      <div className="flex min-w-0 flex-auto flex-col">
        <span className="truncate text-sm">{you ? <Trans message=":name (you)" values={{name}} /> : name}</span>
        {email && <span className="truncate text-xs text-muted">{email}</span>}
      </div>
      {children}
    </div>
  );
}

function AccessSelect({value, onChange, options, label}: {value: number; onChange: (value: number) => void; options: number[]; label: string}) {
  return (
    <Select size="xs" className="w-[132px] flex-shrink-0" aria-label={label} selectedValue={value} onSelectionChange={(next: PrimitiveValue) => onChange(Number(next))}>
      {options.map(option => (
        <Option key={option} value={option}>
          <Trans {...ACCESS_LABEL[option]} />
        </Option>
      ))}
    </Select>
  );
}

function UserRangeDialog({initial, self, isNew}: {initial: RangeDraft; self: Self; isNew: boolean}) {
  const {close} = useDialogContext();
  const engine = useEngine();
  const {trans} = useTrans();
  const people = usePeople();
  const [name, setName] = useState(initial.name);
  const [ref, setRef] = useState(plainRef(initial.ref));
  const [type, setType] = useState(initial.type);
  const [users, setUsers] = useState(initial.users.filter(user => user.id !== self.id));
  const [query, setQuery] = useState('');
  const [errors, setErrors] = useState<{name?: MessageDescriptor; ref?: MessageDescriptor}>({});
  const hostUser = engine.host.user;
  const isSelf = (id: string) => id === self.id || (!!hostUser && id === String(hostUser.id));
  const directory = useMemo(() => new Map((people ?? []).map(person => [String(person.id), person])), [people]);
  const choices = (people ?? []).filter(person => !isSelf(String(person.id)) && !users.some(user => user.id === String(person.id)));

  const add = (value: PrimitiveValue) => {
    const person = directory.get(String(value));
    if (person) setUsers(current => [...current, {id: String(person.id), name: person.name || person.email || '', type: ACCESS.edit}]);
    setQuery('');
  };

  const submit = async () => {
    const next: typeof errors = {};
    if (!name.trim()) next.name = message('This field is required.');
    if (!ref.trim()) next.ref = message('This field is required.');
    if (!next.name || !next.ref) {
      const check = await engine.client.host<{name?: string; ref?: string}>('cellUserRangeCheck', name.trim() || 'x', ref.trim() || 'A1');
      if (!next.name && check.name) next.name = message('Start with a letter and use only letters, numbers and spaces.');
      if (!next.ref && check.ref) next.ref = message('The range is not valid.');
    }
    setErrors(next);
    if (next.name || next.ref) return;
    close({name: name.trim(), ref: ref.trim(), type, users: [{id: self.id, name: self.name, type: ACCESS.edit}, ...users]});
  };

  return (
    <Dialog size="w-[520px]">
      <DialogHeader>{isNew ? <Trans message="New protected range" /> : <Trans message="Edit protected range" />}</DialogHeader>
      <DialogBody className="flex flex-col gap-14">
        <div className="grid grid-cols-2 gap-10">
          <TextField
            autoFocus
            label={<Trans message="Name" />}
            maxLength={255}
            value={name}
            invalid={!!errors.name}
            errorMessage={errors.name ? <Trans {...errors.name} /> : undefined}
            onChange={event => setName(event.target.value)}
          />
          <TextField label={<Trans message="Range" />} placeholder="A1:B10" value={ref} invalid={!!errors.ref} errorMessage={errors.ref ? <Trans {...errors.ref} /> : undefined} onChange={event => setRef(event.target.value)} />
        </div>
        <div className="flex flex-col gap-8">
          <span className="text-sm font-medium">
            <Trans message="Who can access this range" />
          </span>
          <ComboBox
            aria-label={trans(message('Add people by name or email'))}
            placeholder={people && !people.length ? trans(message('Only you can edit this range')) : trans(message('Add people by name or email'))}
            allowCustomValue
            disabled={!choices.length}
            inputValue={query}
            onInputValueChange={setQuery}
            onItemSelected={add}
          >
            {choices.map(person => (
              <Option key={String(person.id)} value={String(person.id)} textLabel={`${person.name ?? ''} ${person.email ?? ''}`} description={person.email ?? undefined}>
                {person.name || person.email}
              </Option>
            ))}
          </ComboBox>
          <div className="docs-scrollbar flex max-h-[260px] flex-col overflow-y-auto rounded-xl border border-divider p-4">
            <PersonRow name={hostUser?.name || self.name} email={hostUser?.email} avatar={hostUser?.avatarUrl} you>
              <span className="w-[132px] flex-shrink-0 px-12 text-sm text-muted">
                <Trans {...ACCESS_LABEL[ACCESS.edit]} />
              </span>
            </PersonRow>
            {users.map(user => {
              const person = directory.get(user.id);
              return (
                <PersonRow key={user.id} name={user.name || person?.name || trans(message('Guest'))} email={person?.email} avatar={person?.avatarUrl}>
                  <AccessSelect
                    label={trans(message('Access'))}
                    value={user.type === ACCESS.view ? ACCESS.view : ACCESS.edit}
                    options={[ACCESS.edit, ACCESS.view]}
                    onChange={value => setUsers(current => current.map(item => (item.id === user.id ? {...item, type: value} : item)))}
                  />
                  <Tooltip label={<Trans message="Remove" />}>
                    <IconButton size="xs" aria-label={trans(message('Remove'))} onClick={() => setUsers(current => current.filter(item => item.id !== user.id))}>
                      <CloseIcon size="xs" />
                    </IconButton>
                  </Tooltip>
                </PersonRow>
              );
            })}
            <div className="flex min-h-48 items-center gap-10 rounded-lg px-8 py-4">
              <span className="flex h-32 w-32 flex-shrink-0 items-center justify-center rounded-full bg-hover text-muted">
                <TwoUsersIcon size="sm" />
              </span>
              <span className="min-w-0 flex-auto truncate text-sm">
                <Trans message="Everyone else" />
              </span>
              <AccessSelect label={trans(message('Everyone else'))} value={type} options={[ACCESS.none, ACCESS.view, ACCESS.edit]} onChange={setType} />
              <span className="w-28 flex-shrink-0" />
            </div>
          </div>
        </div>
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

export function UserRangesDialog() {
  const {close} = useDialogContext();
  const engine = useEngine();
  const {trans} = useTrans();
  const {active, sheets} = useSheetList();
  const visible = sheets.filter(sheet => !sheet.hidden);
  const [filter, setFilter] = useState(() => visible.find(sheet => sheet.index === active)?.name ?? ALL_SHEETS);
  const [state, setState] = useState<UserRangesState | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const version = useEngineValue('cell:user-ranges', args => (args[0] as {version?: number} | undefined)?.version ?? 0, 0);
  const engineLocked = useEngineValue('cell:user-ranges', args => !!(args[0] as {locked?: boolean} | undefined)?.locked, false);

  const refresh = useCallback(async () => {
    const next = await engine.client.host<UserRangesState>('cellUserRanges', filter === ALL_SHEETS ? null : filter);
    setState(next);
    setSelected(current => current.filter(id => next.ranges.some(range => range.id === id)));
  }, [engine, filter]);

  useEffect(() => {
    void refresh();
  }, [refresh, version]);

  const ranges = state?.ranges ?? [];
  const anonymous = !!state?.self.anonymous;
  const locked = engineLocked || !!state?.locked;
  const chosen = ranges.filter(range => selected.includes(range.id));
  const editable = (range: UserRange) => range.access === ACCESS.edit && !range.lockedBy && !anonymous;
  const canEdit = chosen.length === 1 && editable(chosen[0]);
  const canDelete = chosen.length > 0 && chosen.every(editable);

  const edit = async (range?: UserRange) => {
    if (!state || locked) return;
    const defaults = range ? null : await engine.client.host<{ref: string; type: number}>('cellUserRangeDefaults');
    const initial: RangeDraft = range
      ? {name: range.name, ref: range.ref, type: range.type, users: range.users}
      : {name: '', ref: defaults?.ref ?? '', type: defaults?.type ?? ACCESS.view, users: [{id: state.self.id, name: state.self.name, type: ACCESS.edit}]};
    const result = await openEngineDialog<{initial: RangeDraft; self: Self; isNew: boolean}, RangeDraft>(engine, UserRangeDialog, {initial, self: state.self, isNew: !range});
    if (!result) return;
    const id = await engine.client.host<string | null>('cellUserRangeSave', range?.id ?? null, result);
    await refresh();
    if (id) setSelected([id]);
  };

  const remove = async () => {
    if (!canDelete) return;
    const body =
      chosen.length > 1 ? (
        <Trans message="Anyone with edit access to the spreadsheet will be able to edit these :count ranges." values={{count: chosen.length}} />
      ) : (
        <Trans message="Anyone with edit access to the spreadsheet will be able to edit “:name”." values={{name: chosen[0].name}} />
      );
    const confirmed = await openEngineDialog(engine, ConfirmationDialog, {
      title: chosen.length > 1 ? <Trans message="Delete protected ranges?" /> : <Trans message="Delete protected range?" />,
      body,
      confirm: <Trans message="Delete" />,
      isDanger: true,
    });
    if (!confirmed) return;
    await engine.client.host('cellUserRangeDelete', chosen.map(range => range.id));
    await refresh();
  };

  const pick = (event: MouseEvent, id: string) => {
    if (event.metaKey || event.ctrlKey) setSelected(current => (current.includes(id) ? current.filter(item => item !== id) : [...current, id]));
    else setSelected([id]);
  };

  return (
    <Dialog size="w-[640px]">
      <DialogHeader>
        <Trans message="Protected ranges" />
      </DialogHeader>
      <DialogBody className="flex min-h-[380px] flex-col gap-12">
        <p className="text-sm text-muted">
          <Trans message="Choose who can view or edit a range. Other people see it as read-only or cannot see it at all." />
        </p>
        <div className="flex flex-wrap items-center gap-6">
          <Select size="sm" className="w-[200px]" aria-label={trans(message('Sheet'))} selectedValue={filter} onSelectionChange={(next: PrimitiveValue) => setFilter(String(next))}>
            {[
              <Option key={ALL_SHEETS} value={ALL_SHEETS}>
                <Trans message="All sheets" />
              </Option>,
              ...visible.map(sheet => (
                <Option key={sheet.name} value={sheet.name}>
                  {sheet.name}
                </Option>
              )),
            ]}
          </Select>
          <span className="flex-auto" />
          <Button variant="outline" size="xs" startIcon={<PlusIcon size="xs" />} disabled={!state || locked || anonymous} onClick={() => void edit()}>
            <Trans message="New range" />
          </Button>
          <Tooltip label={<Trans message="Edit" />}>
            <IconButton size="xs" aria-label={trans(message('Edit'))} disabled={!canEdit || locked} onClick={() => void edit(chosen[0])}>
              <EditIcon size="sm" />
            </IconButton>
          </Tooltip>
          <Tooltip label={<Trans message="Delete" />}>
            <IconButton size="xs" aria-label={trans(message('Delete'))} disabled={!canDelete} onClick={() => void remove()}>
              <DeleteIcon size="sm" />
            </IconButton>
          </Tooltip>
        </div>
        <div className="flex min-h-0 flex-auto flex-col rounded-xl border border-divider p-4">
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_96px_20px] gap-10 px-8 py-6 text-xs text-muted">
            <span>
              <Trans message="Name" />
            </span>
            <span>
              <Trans message="Range" />
            </span>
            <span>
              <Trans message="Your access" />
            </span>
            <span />
          </div>
          <div className="docs-scrollbar flex min-h-0 flex-auto flex-col overflow-y-auto">
            {ranges.length ? (
              ranges.map(range => (
                <button
                  key={range.id}
                  type="button"
                  className={clsx(
                    'grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_96px_20px] items-center gap-10 rounded-lg px-8 py-6 text-left text-sm',
                    selected.includes(range.id) ? 'bg-selected' : 'hover:bg-hover',
                  )}
                  onClick={event => pick(event, range.id)}
                  onDoubleClick={() => editable(range) && void edit(range)}
                  onKeyDown={event => event.key === 'Delete' && void remove()}
                >
                  <span className="truncate">{range.name}</span>
                  <span className="truncate text-muted">{plainRef(range.ref)}</span>
                  <span className="truncate text-muted">
                    <Trans {...ACCESS_LABEL[range.access] ?? ACCESS_LABEL[ACCESS.view]} />
                  </span>
                  {range.lockedBy ? (
                    <Tooltip label={<Trans message="Someone else is editing this range." />}>
                      <span className="flex text-muted">
                        <LockIcon size="xs" />
                      </span>
                    </Tooltip>
                  ) : (
                    <span />
                  )}
                </button>
              ))
            ) : (
              <span className="px-8 py-6 text-sm text-muted">{state ? <Trans message="No protected ranges yet." /> : null}</span>
            )}
          </div>
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="flat" color="primary" onClick={() => close(true)}>
          <Trans message="Done" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
