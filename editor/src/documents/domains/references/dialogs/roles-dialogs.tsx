import {useCallback, useEffect, useMemo, useState} from 'react';
import {Button, ConfirmationDialog, Option, type PrimitiveValue, Select, TextField, useDialogContext} from '../../../../ui';
import {message, Trans, useTrans} from '../../../../i18n';
import {ColorButton} from '../../../../shell/color/color-button';
import {useEngine, useEngineValue} from '../../../../engine/engine-context';
import {openEngineDialog} from '../../../../shell/engine-dialog';
import {FormRole, toHex, toRgb} from '../asc';
import {CancelButton, Label, PickList, PrimaryButton, RefsDialog} from '../ui';

const ROLE_COLORS = ['#FEF8E5', '#FFEFBF', '#E2EFD8', '#C6E0B3', '#EDEDED', '#DBDBDB', '#CDD6E4', '#A2B2CA', '#DDEBF6', '#C2DDF2', '#FBECE2', '#F7D9C6'];

export function RolesManagerDialog() {
  const engine = useEngine();
  const {trans} = useTrans();
  const roleEvents = useEngineValue('docs:refs:roles', args => args[0] as FormRole[], [] as FormRole[]);
  const [roles, setRoles] = useState<FormRole[]>([]);
  const [selected, setSelected] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const list = await engine.client.host<FormRole[]>('refsRoles');
    setRoles(list ?? []);
  }, [engine]);

  useEffect(() => {
    void refresh();
  }, [refresh, roleEvents]);

  useEffect(() => {
    setSelected(current => (current && roles.some(role => role.name === current) ? current : (roles[roles.length - 1]?.name ?? null)));
  }, [roles]);

  const current = roles.find(role => role.name === selected) ?? null;
  const index = current ? roles.indexOf(current) : -1;
  const anyone = (role: FormRole) => role.name || trans(message('Anyone'));

  const edit = async (existing: FormRole | null) => {
    const result = await openEngineDialog<RoleEditProps, {name: string; color: string | null}>(engine, RoleEditDialog, {role: existing});
    if (!result) return;
    await engine.client.host('refsRoleSave', existing ? existing.name : null, {name: result.name, color: result.color ? toRgb(result.color) : null});
    setSelected(result.name);
    void refresh();
  };

  const remove = async () => {
    if (!current) return;
    let toRole: string | undefined;
    if (roles.length === 1 || current.fields < 1) {
      const confirmed = await openEngineDialog(engine, ConfirmationDialog, {
        isDanger: true,
        title: <Trans message="Delete role" />,
        body:
          roles.length === 1 ? (
            <Trans message='Are you sure you want to delete the role ":name"? A default role will be created in its place.' values={{name: anyone(current)}} />
          ) : (
            <Trans message='Are you sure you want to delete the role ":name"?' values={{name: anyone(current)}} />
          ),
        confirm: <Trans message="Delete" />,
      });
      if (!confirmed) return;
    } else {
      toRole = await openEngineDialog<RoleDeleteProps, string>(engine, RoleDeleteDialog, {
        roles: roles.filter(role => role.name !== current.name),
      });
      if (toRole === undefined) return;
    }
    await engine.client.host('refsRoleRemove', current.name, toRole);
    void refresh();
  };

  const move = async (up: boolean) => {
    if (!current) return;
    await engine.client.host('refsRoleMove', current.name, up);
    void refresh();
  };

  return (
    <RefsDialog title={message('Manage roles')} size="sm" bodyClassName="flex flex-col gap-12" footer={<CancelButton label={message('Close')} />}>
      <div className="text-sm text-muted">
        <Trans message="Add roles and set the order in which the fillers receive and sign the document" />
      </div>
      <PickList
        height={180}
        items={roles.map(role => ({key: role.name, label: role.name}))}
        selected={selected}
        onSelect={setSelected}
        empty={<Trans message="No roles have been created yet." />}
        renderItem={item => {
          const role = roles.find(entry => entry.name === item.key)!;
          return (
            <span className="flex items-center gap-8">
              <span className="h-[14px] w-[14px] flex-shrink-0 rounded" style={{background: toHex(role.color) ?? 'transparent'}} />
              <span className="min-w-0 flex-auto truncate">{anyone(role)}</span>
              <span className="text-xs text-muted">{role.fields}</span>
            </span>
          );
        }}
      />
      <div className="flex items-center gap-4">
        <Button variant="flat" color="chip" onClick={() => void edit(null)}>
          <Trans message="New" />
        </Button>
        <Button variant="text" size="xs" disabled={!current} onClick={() => current && void edit(current)}>
          <Trans message="Edit" />
        </Button>
        <Button variant="text" size="xs" disabled={!current} onClick={() => void remove()}>
          <Trans message="Delete" />
        </Button>
        <div className="flex-auto" />
        <Button variant="text" size="xs" disabled={index < 1} onClick={() => void move(true)}>
          <Trans message="Move role up" />
        </Button>
        <Button variant="text" size="xs" disabled={index < 0 || index > roles.length - 2} onClick={() => void move(false)}>
          <Trans message="Move role down" />
        </Button>
      </div>
    </RefsDialog>
  );
}

interface RoleEditProps {
  role: FormRole | null;
}

function RoleEditDialog({role}: RoleEditProps) {
  const engine = useEngine();
  const {close} = useDialogContext();
  const {trans} = useTrans();
  const [name, setName] = useState(role?.name ?? '');
  const [color, setColor] = useState<string | null>(role ? toHex(role.color) : ROLE_COLORS[1]);
  const [error, setError] = useState<string | undefined>();

  const apply = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError(trans(message('Role name must not be empty.')));
      return;
    }
    if (!(role && trimmed === role.name) && (await engine.client.host<boolean>('refsRoleExists', trimmed))) {
      setError(trans(message('A role with this name already exists.')));
      return;
    }
    close({name: trimmed, color});
  };

  return (
    <RefsDialog
      title={role ? message('Edit role') : message('Create new role')}
      size="xs"
      bodyClassName="flex flex-col gap-12"
      footer={
        <>
          <CancelButton />
          <PrimaryButton label={message('OK')} onClick={apply} />
        </>
      }
    >
      <TextField
        autoFocus
        label={<Trans message="Role name" />}
        placeholder={trans(message('For example: applicant, client, sales representative'))}
        value={name}
        errorMessage={error}
        onChange={event => {
          setName(event.target.value);
          setError(undefined);
        }}
      />
      <div>
        <Label>
          <Trans message="Color" />
        </Label>
        <ColorButton
          value={color}
          label={trans(message('Color'))}
          empty={[{kind: 'none', label: <Trans message="No highlighting" />, active: color === null, onPick: () => setColor(null)}]}
          onChange={hex => setColor(hex)}
        />
      </div>
    </RefsDialog>
  );
}

interface RoleDeleteProps {
  roles: FormRole[];
}

function RoleDeleteDialog({roles}: RoleDeleteProps) {
  const {close} = useDialogContext();
  const {trans} = useTrans();
  const [target, setTarget] = useState<string>(roles[0]?.name ?? '');
  const options = useMemo(() => roles.map(role => ({value: role.name, label: role.name || trans(message('Anyone'))})), [roles, trans]);

  return (
    <RefsDialog
      title={message('Delete role')}
      size="xs"
      bodyClassName="flex flex-col gap-12"
      footer={
        <>
          <CancelButton />
          <PrimaryButton label={message('OK')} onClick={() => close(target)} />
        </>
      }
    >
      <div className="text-sm">
        <Trans message="To delete this role, you need to move the fields associated with it to another role." />
      </div>
      <Select label={<Trans message="Move the fields to" />} selectedValue={target} onSelectionChange={(value: PrimitiveValue) => setTarget(String(value))}>
        {options.map(option => (
          <Option key={option.value} value={option.value}>
            {option.label}
          </Option>
        ))}
      </Select>
    </RefsDialog>
  );
}

export function SaveFormDialog({roles}: {roles: FormRole[]}) {
  const {close} = useDialogContext();
  const {trans} = useTrans();
  const filling = roles.filter(role => role.fields > 0);

  return (
    <RefsDialog
      title={message('Save as form')}
      size="sm"
      bodyClassName="flex flex-col gap-10"
      footer={
        <>
          <CancelButton />
          <PrimaryButton label={message('Save')} onClick={() => close(true)} />
        </>
      }
    >
      <div className="text-sm">
        <Trans message="When saving as PDF, only roles with fields are added to the filling list." />
      </div>
      <Label className="mb-0">
        <Trans message="Filling list" />
      </Label>
      <PickList
        height={116}
        items={filling.map((role, index) => ({key: index, label: role.name || trans(message('Anyone'))}))}
        selected={null}
        onSelect={() => {}}
        empty={<Trans message="There are no roles associated with fields." />}
      />
    </RefsDialog>
  );
}
