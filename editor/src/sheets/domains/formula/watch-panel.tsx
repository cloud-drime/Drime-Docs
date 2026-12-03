import {useEffect, useState} from 'react';
import clsx from 'clsx';
import {DeleteIcon, PlusIcon, ShowIcon} from '@drime-docs/icons';
import {message, Trans, useTrans} from '../../../i18n';
import {Button, IconButton, Tooltip} from '../../../ui';
import {useEngine} from '../../../engine/engine-context';
import {useEditorMode} from '../../../commands/command-context';
import {PanelHeader} from '../../../shell/panels/panel-header';
import {pickRange, SELECTION_DIALOG} from './range-picker';

interface Watch {
  book: string;
  sheet: string;
  name: string | null;
  cell: string;
  value: string;
  formula: string;
}

function quoteSheet(name: string) {
  return `'${name.replace(/'/g, "''")}'`;
}

export function WatchPanel() {
  const engine = useEngine();
  const {trans} = useTrans();
  const viewing = useEditorMode() === 'view';
  const [watches, setWatches] = useState<Watch[]>([]);
  const [selected, setSelected] = useState<number[]>([]);

  useEffect(() => {
    void engine.client
      .host<Watch[]>('cellWatches')
      .then(list => setWatches(list ?? []))
      .catch(() => {});
    return engine.store.subscribe('cell:formula-watches', () => setWatches((engine.store.get('cell:formula-watches')?.[0] as Watch[]) ?? []));
  }, [engine]);

  useEffect(() => setSelected(current => current.filter(index => index < watches.length)), [watches.length]);

  const add = async () => {
    const range = await engine.client.host<string>('cellCurrentRange').catch(() => '');
    const picked = await pickRange({type: SELECTION_DIALOG.chart, value: range, title: message('Cells to watch')});
    if (picked) setWatches((await engine.client.host<Watch[]>('cellAddWatch', picked).catch(() => null)) ?? watches);
    engine.focus();
  };

  const remove = async (all: boolean) => {
    const next = await engine.client.host<Watch[]>('cellDeleteWatches', all ? [] : selected, all).catch(() => null);
    if (next) setWatches(next);
    setSelected([]);
  };

  const goTo = (watch: Watch) => {
    void engine.client.host('cellGoTo', `${quoteSheet(watch.sheet)}!${watch.cell}`).catch(() => {});
    engine.focus();
  };

  return (
    <div className="flex min-h-0 flex-auto flex-col">
      <PanelHeader
        icon={<ShowIcon size="sm" />}
        title={<Trans message="Watch window" />}
        actions={
          <Tooltip label={<Trans message="Add watch" />}>
            <IconButton size="sm" aria-label={trans(message('Add watch'))} disabled={viewing} onClick={() => void add()}>
              <PlusIcon />
            </IconButton>
          </Tooltip>
        }
      />
      <div className="flex min-h-0 flex-auto flex-col gap-4 p-10">
        {watches.length === 0 ? (
          <div className="flex flex-auto flex-col items-center justify-center gap-12 px-20 text-center text-sm text-muted">
            <Trans message="Watch cells on any sheet and follow their values and formulas while you work." />
            <Button variant="outline" disabled={viewing} startIcon={<PlusIcon />} onClick={() => void add()}>
              <Trans message="Add watch" />
            </Button>
          </div>
        ) : (
          <>
            <div role="listbox" aria-multiselectable className="flex flex-col gap-2">
              {watches.map((watch, index) => {
                const active = selected.includes(index);
                return (
                  <button
                    key={`${watch.sheet}!${watch.cell}`}
                    type="button"
                    role="option"
                    aria-selected={active}
                    className={clsx('flex w-full flex-col gap-2 rounded-xl px-10 py-8 text-left outline-none', active ? 'bg-selected' : 'hover:bg-hover')}
                    onClick={event =>
                      setSelected(current =>
                        event.ctrlKey || event.metaKey ? (current.includes(index) ? current.filter(item => item !== index) : [...current, index]) : [index],
                      )
                    }
                    onDoubleClick={() => goTo(watch)}
                  >
                    <span className="flex w-full items-baseline gap-8 text-sm">
                      <span className="truncate font-medium">
                        {watch.sheet}!{watch.cell}
                      </span>
                      {watch.name && <span className="truncate text-xs text-muted">{watch.name}</span>}
                      <span className="ml-auto max-w-[45%] truncate tabular-nums">{watch.value}</span>
                    </span>
                    {watch.formula && <span className="w-full truncate font-mono text-xs text-muted">{watch.formula}</span>}
                  </button>
                );
              })}
            </div>
            <div className="mt-auto flex items-center gap-6 pt-8">
              <Button variant="outline" size="xs" disabled={!selected.length || viewing} startIcon={<DeleteIcon />} onClick={() => void remove(false)}>
                <Trans message="Delete watch" />
              </Button>
              <Button variant="text" size="xs" disabled={viewing} onClick={() => void remove(true)}>
                <Trans message="Delete all" />
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
