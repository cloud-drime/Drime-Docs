import {useEffect, useState} from 'react';
import clsx from 'clsx';
import {ArrowDownIcon, ArrowUpIcon, CopyIcon, DeleteIcon, PlusIcon} from '@drime-docs/icons';
import {message, Trans, useTrans} from '../../../../i18n';
import {Button, Checkbox, Dialog, DialogBody, DialogFooter, DialogHeader, IconButton, Option, type PrimitiveValue, Radio, RadioGroup, Select, TextField, Tooltip, useDialogContext} from '../../../../ui';
import {useEngine} from '../../../../engine/engine-context';

const SORT_BY = {value: 6, fill: 3, font: 4} as const;

interface SortColumn {
  index: number;
  name: string;
}

export interface SortSnapshot {
  hasHeaders: boolean;
  columnSort: boolean;
  lockHeaders: boolean;
  lockOrientation: boolean;
  columns: SortColumn[];
  levels: {index: number; sortBy: number; descending: boolean; color: string | null}[];
  range: string;
}

interface LevelInfo {
  isText: boolean;
  fill: (string | null)[];
  font: (string | null)[];
}

interface Level {
  key: number;
  index: number | null;
  sortBy: number;
  descending: boolean;
  colorIndex: number;
}

const MAX_LEVELS = 64;
let keys = 0;

function Swatch({color, fill}: {color: string | null; fill: boolean}) {
  if (!color) {
    return (
      <span className="flex items-center gap-8">
        <span className="h-14 w-14 rounded-[4px] border border-divider" />
        {fill ? <Trans message="No fill" /> : <Trans message="Automatic" />}
      </span>
    );
  }
  return (
    <span className="flex items-center gap-8">
      <span className="h-14 w-14 rounded-[4px] border border-divider" style={{background: color}} />
      {color.toUpperCase()}
    </span>
  );
}

export function SortDialog({snapshot}: {snapshot: SortSnapshot}) {
  const {close} = useDialogContext();
  const engine = useEngine();
  const {trans} = useTrans();
  const [hasHeaders, setHasHeaders] = useState(snapshot.hasHeaders);
  const [columnSort, setColumnSort] = useState(snapshot.columnSort);
  const [columns, setColumns] = useState(snapshot.columns);
  const [infos, setInfos] = useState<Record<number, LevelInfo>>({});
  const [selected, setSelected] = useState(0);
  const [more, setMore] = useState('');
  const [moreError, setMoreError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [levels, setLevels] = useState<Level[]>(() => {
    if (snapshot.levels.length) {
      return snapshot.levels.map(level => ({key: ++keys, index: level.index, sortBy: level.sortBy, descending: level.descending, colorIndex: 0}));
    }
    return [{key: ++keys, index: snapshot.columns.length === 1 ? snapshot.columns[0].index : null, sortBy: SORT_BY.value, descending: false, colorIndex: 0}];
  });

  const loadInfo = (index: number | null) => {
    if (index === null || infos[index]) return;
    void engine.client.host<LevelInfo>('cellSortLevel', index).then(info => setInfos(current => ({...current, [index]: info})));
  };

  useEffect(() => {
    levels.forEach(level => loadInfo(level.index));
  });

  const update = (key: number, change: Partial<Level>) => {
    setError(null);
    setLevels(current => current.map(level => (level.key === key ? {...level, ...change} : level)));
  };

  const add = () => {
    if (levels.length >= MAX_LEVELS) return;
    const next = [...levels];
    next.splice(selected + 1, 0, {key: ++keys, index: null, sortBy: SORT_BY.value, descending: false, colorIndex: 0});
    setLevels(next);
    setSelected(selected + 1);
  };

  const copy = () => {
    if (levels.length >= MAX_LEVELS || !levels[selected]) return;
    const next = [...levels];
    next.splice(selected + 1, 0, {...levels[selected], key: ++keys});
    setLevels(next);
    setSelected(selected + 1);
  };

  const remove = () => {
    if (levels.length <= 1) return;
    setLevels(levels.filter((_, index) => index !== selected));
    setSelected(Math.max(0, selected - 1));
  };

  const move = (delta: number) => {
    const target = selected + delta;
    if (target < 0 || target >= levels.length) return;
    const next = [...levels];
    [next[selected], next[target]] = [next[target], next[selected]];
    setLevels(next);
    setSelected(target);
  };

  const changeOptions = async (headers: boolean, byColumn: boolean) => {
    const orientationChanged = byColumn !== columnSort;
    setHasHeaders(headers);
    setColumnSort(byColumn);
    const next = await engine.client.host<SortColumn[]>('cellSortOptions', headers, byColumn);
    setColumns(next);
    setInfos({});
    if (orientationChanged) setLevels(current => current.map(level => ({...level, index: next[0]?.index ?? null, colorIndex: 0})));
  };

  const addRange = async () => {
    const result = await engine.client.host<{index?: number; columns?: SortColumn[]; error?: string}>('cellSortAddRange', more, columnSort);
    if (result.error) {
      setMoreError(result.error);
      return;
    }
    setColumns(result.columns ?? columns);
    if (levels[selected] && result.index !== undefined) update(levels[selected].key, {index: result.index});
    setMore('');
  };

  const nameOf = (index: number | null) => columns.find(column => column.index === index)?.name ?? '';

  const submit = async () => {
    if (levels.some(level => level.index === null)) {
      setError('missing');
      return;
    }
    const seen = new Set<string>();
    for (const level of levels) {
      const key = `${level.index}-${level.sortBy}-${level.sortBy === SORT_BY.value ? '' : level.colorIndex}`;
      if (seen.has(key)) {
        setError(nameOf(level.index));
        return;
      }
      seen.add(key);
    }
    await engine.client.host('cellSortApply', {
      hasHeaders,
      columnSort,
      levels: levels.map(level => ({index: level.index, sortBy: level.sortBy, descending: level.descending, colorIndex: level.colorIndex})),
    });
    close(true);
  };

  const cancel = () => {
    void engine.client.host('cellSortCancel');
    close();
  };

  const orderLabels = (level: Level) => {
    const info = level.index === null ? undefined : infos[level.index];
    if (level.sortBy !== SORT_BY.value) return columnSort ? [message('At the top'), message('At the bottom')] : [message('On the left'), message('On the right')];
    if (info?.isText) return [message('A to Z'), message('Z to A')];
    return [message('Ascending'), message('Descending')];
  };

  return (
    <Dialog size="w-[760px]">
      <DialogHeader>
        <Trans message="Sort range" />
      </DialogHeader>
      <DialogBody className="flex h-[440px] flex-col gap-14">
        <div className="flex flex-wrap items-center gap-x-20 gap-y-8">
          <span className="text-sm text-muted">{snapshot.range}</span>
          <Checkbox checked={hasHeaders} disabled={snapshot.lockHeaders || !columnSort} onChange={event => void changeOptions(event.target.checked, columnSort)}>
            <Trans message="Data has a header row" />
          </Checkbox>
          <RadioGroup orientation="horizontal" className="flex gap-16" disabled={snapshot.lockOrientation}>
            <Radio checked={columnSort} onChange={() => void changeOptions(hasHeaders, true)}>
              <Trans message="Top to bottom" />
            </Radio>
            <Radio checked={!columnSort} onChange={() => void changeOptions(false, false)}>
              <Trans message="Left to right" />
            </Radio>
          </RadioGroup>
        </div>
        <div className="flex items-center gap-4">
          <Button variant="outline" size="xs" startIcon={<PlusIcon size="xs" />} disabled={levels.length >= MAX_LEVELS} onClick={add}>
            <Trans message="Add level" />
          </Button>
          <Tooltip label={<Trans message="Copy level" />}>
            <IconButton size="xs" aria-label={trans(message('Copy level'))} disabled={levels.length >= MAX_LEVELS} onClick={copy}>
              <CopyIcon size="sm" />
            </IconButton>
          </Tooltip>
          <Tooltip label={<Trans message="Delete level" />}>
            <IconButton size="xs" aria-label={trans(message('Delete level'))} disabled={levels.length <= 1} onClick={remove}>
              <DeleteIcon size="sm" />
            </IconButton>
          </Tooltip>
          <Tooltip label={<Trans message="Move up" />}>
            <IconButton size="xs" aria-label={trans(message('Move up'))} disabled={selected === 0} onClick={() => move(-1)}>
              <ArrowUpIcon size="sm" />
            </IconButton>
          </Tooltip>
          <Tooltip label={<Trans message="Move down" />}>
            <IconButton size="xs" aria-label={trans(message('Move down'))} disabled={selected >= levels.length - 1} onClick={() => move(1)}>
              <ArrowDownIcon size="sm" />
            </IconButton>
          </Tooltip>
        </div>
        <div className="docs-scrollbar flex min-h-0 flex-auto flex-col gap-4 overflow-y-auto">
          {levels.map((level, position) => {
            const info = level.index === null ? undefined : infos[level.index];
            const colors = level.sortBy === SORT_BY.fill ? info?.fill ?? [] : info?.font ?? [];
            const [ascending, descending] = orderLabels(level);
            return (
              <div
                key={level.key}
                className={clsx('grid grid-cols-[88px_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] items-center gap-8 rounded-xl px-8 py-6', position === selected ? 'bg-selected' : 'hover:bg-hover')}
                onFocusCapture={() => setSelected(position)}
                onMouseDown={() => setSelected(position)}
              >
                <span className="text-sm text-muted">{position === 0 ? <Trans message="Sort by" /> : <Trans message="Then by" />}</span>
                <Select aria-label={trans(message('Column'))} selectedValue={level.index} placeholder={<Trans message="Choose" />} onSelectionChange={(next: PrimitiveValue) => update(level.key, {index: Number(next), colorIndex: 0})}>
                  {columns.map(column => (
                    <Option key={column.index} value={column.index}>
                      {column.name}
                    </Option>
                  ))}
                </Select>
                <Select aria-label={trans(message('Sort on'))} selectedValue={level.sortBy} onSelectionChange={(next: PrimitiveValue) => update(level.key, {sortBy: Number(next), colorIndex: 0})}>
                  <Option value={SORT_BY.value}>
                    <Trans message="Values" />
                  </Option>
                  <Option value={SORT_BY.fill}>
                    <Trans message="Cell color" />
                  </Option>
                  <Option value={SORT_BY.font}>
                    <Trans message="Font color" />
                  </Option>
                </Select>
                {level.sortBy === SORT_BY.value ? (
                  <span />
                ) : (
                  <Select aria-label={trans(message('Color'))} disabled={!colors.length} selectedValue={level.colorIndex} onSelectionChange={(next: PrimitiveValue) => update(level.key, {colorIndex: Number(next)})}>
                    {colors.map((color, index) => (
                      <Option key={index} value={index}>
                        <Swatch color={color} fill={level.sortBy === SORT_BY.fill} />
                      </Option>
                    ))}
                  </Select>
                )}
                <Select aria-label={trans(message('Order'))} selectedValue={level.descending ? 'desc' : 'asc'} onSelectionChange={(next: PrimitiveValue) => update(level.key, {descending: next === 'desc'})}>
                  <Option value="asc">
                    <Trans {...ascending} />
                  </Option>
                  <Option value="desc">
                    <Trans {...descending} />
                  </Option>
                </Select>
              </div>
            );
          })}
        </div>
        <div className="flex items-end gap-8">
          <TextField
            className="min-w-0 flex-auto"
            label={columnSort ? <Trans message="Add a column outside the list" /> : <Trans message="Add a row outside the list" />}
            placeholder="C1"
            value={more}
            invalid={!!moreError}
            errorMessage={
              moreError === 'CustomSortMoreOneSelectedError' ? (
                columnSort ? <Trans message="More than one column is selected." /> : <Trans message="More than one row is selected." />
              ) : moreError === 'CustomSortNotOriginalSelectError' ? (
                columnSort ? <Trans message="This column is not in the range being sorted." /> : <Trans message="This row is not in the range being sorted." />
              ) : moreError ? (
                <Trans message="The range is not valid." />
              ) : undefined
            }
            onChange={event => {
              setMoreError(null);
              setMore(event.target.value);
            }}
          />
          <Button variant="outline" disabled={!more} onClick={() => void addRange()}>
            <Trans message="Add" />
          </Button>
        </div>
        {error && (
          <p className="text-sm text-danger">
            {levels.some(level => level.index === null) ? <Trans message="Every level needs a column or a row." /> : <Trans message=":name is sorted the same way twice. Remove the duplicate level." values={{name: error}} />}
          </p>
        )}
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={cancel}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" onClick={() => void submit()}>
          <Trans message="Sort" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
