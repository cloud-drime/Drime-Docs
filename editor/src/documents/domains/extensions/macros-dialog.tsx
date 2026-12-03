import {useEffect, useState} from 'react';
import clsx from 'clsx';
import {CopyIcon, DeleteIcon, PlayIcon, PlusIcon} from '@drime-docs/icons';
import {message, Trans, useTrans} from '../../../i18n';
import {Button, Dialog, DialogBody, DialogFooter, DialogHeader, IconButton, Menu, MenuItem, MenuTrigger, Switch, TextField, toast, Tooltip, useDialogContext} from '../../../ui';
import {useEngine} from '../../../engine/engine-context';
import {CodeEditor} from './code-editor';
import {BLANK_MACRO, MACRO_EXAMPLES} from './examples';
import {listMacros, type Macro, newGuid, runMacroCode, saveMacros, trustCode} from './macros-store';

interface Status {
  ok: boolean;
  text: string;
}

function nextName(macros: Macro[], base: string) {
  const taken = new Set(macros.map(macro => macro.name));
  for (let index = macros.length + 1; ; index++) {
    const name = `${base} ${index}`;
    if (!taken.has(name)) return name;
  }
}

export function MacrosDialog({select}: {select?: string}) {
  const {close} = useDialogContext();
  const engine = useEngine();
  const {trans} = useTrans();
  const [macros, setMacros] = useState<Macro[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [canEdit, setCanEdit] = useState(true);
  const [touched, setTouched] = useState<Set<string>>(() => new Set());
  const [status, setStatus] = useState<Status | null>(null);
  const [running, setRunning] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let live = true;
    void listMacros(engine).then(list => {
      if (!live) return;
      setMacros(list.macros);
      setCanEdit(list.canEdit);
      const initial = list.macros.find(macro => macro.guid === select) ?? list.macros[list.current] ?? list.macros[0];
      setSelected(initial?.guid ?? null);
      setLoaded(true);
    });
    return () => {
      live = false;
    };
  }, [engine, select]);

  const current = macros.find(macro => macro.guid === selected) ?? null;

  const touch = (guid: string) => setTouched(previous => new Set(previous).add(guid));

  const update = (patch: Partial<Macro>) => {
    if (!current) return;
    setMacros(list => list.map(macro => (macro.guid === current.guid ? {...macro, ...patch} : macro)));
    touch(current.guid);
    if (patch.value !== undefined) setStatus(null);
  };

  const add = (name: string, value: string) => {
    const macro: Macro = {guid: newGuid(), name, autostart: false, value};
    setMacros(list => [...list, macro]);
    setSelected(macro.guid);
    touch(macro.guid);
    setStatus(null);
  };

  const create = () => add(nextName(macros, trans(message('Macro'))), BLANK_MACRO);

  const addExample = (id: string | number) => {
    const example = MACRO_EXAMPLES.find(item => item.id === id);
    if (example) add(trans(example.name), example.code);
  };

  const duplicate = () => {
    if (current) add(trans(message(':name (copy)', {values: {name: current.name}})), current.value);
  };

  const remove = () => {
    if (!current) return;
    const index = macros.indexOf(current);
    const rest = macros.filter(macro => macro !== current);
    setMacros(rest);
    setSelected(rest[Math.min(index, rest.length - 1)]?.guid ?? null);
    setStatus(null);
  };

  const run = async () => {
    if (!current) return;
    setRunning(true);
    await trustCode([current.value]);
    const result = await runMacroCode(engine, current.value).catch(error => ({ok: false, error: String(error), code: 'error'}));
    setRunning(false);
    setStatus(result.ok ? {ok: true, text: trans(message('Ran without errors'))} : {ok: false, text: result.error ?? trans(message('The macro could not run.'))});
  };

  const save = async () => {
    setSaving(true);
    const named = macros.map(macro => ({...macro, name: macro.name.trim() || trans(message('Macro'))}));
    const result = await saveMacros(engine, named, current ? named.findIndex(macro => macro.guid === current.guid) : -1).catch(() => ({saved: false}));
    setSaving(false);
    if (!result.saved) {
      toast.danger(message('The macros could not be saved. Someone may be editing them at the same time; try again.'));
      return;
    }
    await trustCode(named.filter(macro => touched.has(macro.guid)).map(macro => macro.value));
    close(true);
  };

  return (
    <Dialog size="2xl">
      <DialogHeader>
        <Trans message="Macros" />
      </DialogHeader>
      <DialogBody>
        <div className="grid h-[440px] grid-cols-[208px_minmax(0,1fr)] gap-16">
          <div className="flex min-h-0 flex-col gap-10">
            <div role="listbox" aria-label={trans(message('Macros'))} className="docs-scrollbar -mx-2 min-h-0 flex-auto overflow-y-auto px-2">
              {macros.map(macro => (
                <button
                  key={macro.guid}
                  type="button"
                  role="option"
                  aria-selected={macro.guid === selected}
                  className={clsx(
                    'flex h-40 w-full items-center gap-8 rounded-lg px-10 text-left text-sm text-main',
                    macro.guid === selected ? 'bg-selected' : 'hover:bg-hover',
                  )}
                  onClick={() => {
                    setSelected(macro.guid);
                    setStatus(null);
                  }}
                >
                  <span className="min-w-0 flex-auto truncate">{macro.name.trim() || <Trans message="Macro" />}</span>
                  {macro.autostart && (
                    <span className="flex-shrink-0 text-xs text-muted">
                      <Trans message="On open" />
                    </span>
                  )}
                </button>
              ))}
              {loaded && !macros.length && (
                <p className="px-10 py-8 text-sm text-muted">
                  <Trans message="No macros yet" />
                </p>
              )}
            </div>
            <div className="flex gap-8">
              <Button variant="outline" className="flex-auto" startIcon={<PlusIcon size="sm" />} disabled={!canEdit} onClick={create}>
                <Trans message="New" />
              </Button>
              <MenuTrigger onItemSelected={addExample} placement="top-start">
                <Button variant="outline" disabled={!canEdit}>
                  <Trans message="Examples" />
                </Button>
                <Menu>
                  {MACRO_EXAMPLES.map(example => (
                    <MenuItem key={example.id} value={example.id}>
                      <span className="flex flex-col py-2">
                        <span>
                          <Trans {...example.name} />
                        </span>
                        <span className="text-xs text-muted">
                          <Trans {...example.description} />
                        </span>
                      </span>
                    </MenuItem>
                  ))}
                </Menu>
              </MenuTrigger>
            </div>
          </div>

          {current ? (
            <div className="flex min-h-0 min-w-0 flex-col gap-12">
              <div className="flex items-end gap-4">
                <TextField
                  className="min-w-0 flex-auto"
                  label={<Trans message="Name" />}
                  value={current.name}
                  maxLength={200}
                  disabled={!canEdit}
                  onChange={event => update({name: event.target.value})}
                />
                <Tooltip label={<Trans message="Duplicate" />}>
                  <IconButton aria-label={trans(message('Duplicate'))} disabled={!canEdit} onClick={duplicate}>
                    <CopyIcon size="sm" />
                  </IconButton>
                </Tooltip>
                <Tooltip label={<Trans message="Delete" />}>
                  <IconButton aria-label={trans(message('Delete'))} disabled={!canEdit} onClick={remove}>
                    <DeleteIcon size="sm" />
                  </IconButton>
                </Tooltip>
              </div>
              <CodeEditor className="flex-auto" label={trans(message('Macro code'))} value={current.value} disabled={!canEdit} onChange={value => update({value})} />
              <div className="flex min-h-40 items-center gap-12">
                <Switch checked={current.autostart} disabled={!canEdit} onChange={event => update({autostart: event.target.checked})}>
                  <Trans message="Run when the document opens" />
                </Switch>
                <span role="status" className={clsx('min-w-0 flex-auto truncate text-right text-xs', status?.ok === false ? 'text-danger' : 'text-muted')}>
                  {status?.text}
                </span>
                <Button variant="outline" startIcon={<PlayIcon size="sm" />} isLoading={running} disabled={!canEdit || running} onClick={() => void run()}>
                  <Trans message="Run" />
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center rounded-xl bg-alt p-24 text-center text-sm text-muted">
              {loaded && <Trans message="Create a macro, or start from an example. Macros are saved in the document and run with a click." />}
            </div>
          )}
        </div>
        {!canEdit && (
          <p className="mt-12 text-xs text-muted">
            <Trans message="You can read this document's macros but not change or run them." />
          </p>
        )}
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" isLoading={saving} disabled={!canEdit || !loaded || saving} onClick={() => void save()}>
          <Trans message="Save" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
