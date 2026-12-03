import {DragEvent, ReactNode, useCallback, useEffect, useState} from 'react';
import clsx from 'clsx';
import {MoreVertIcon, RefreshLineIcon, SelectAllIcon, SettingsIcon} from '@drime-docs/icons';
import {message, type MessageDescriptor, Trans, useTrans} from '../../../i18n';
import {Button, Checkbox, IconButton, Option, type PrimitiveValue, SearchField, Select, Tooltip} from '../../../ui';
import {useEngine} from '../../../engine/engine-context';
import {useEditorMode} from '../../../commands/command-context';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {PanelHeader} from '../../../shell/panels/panel-header';
import {ActionMenuButton, type ActionItem} from '../../../shell/menus/action-menu';
import {usePivotName} from './data-state';
import {PivotAdvancedDialog, PivotFieldDialog, ValueFieldDialog, type PivotAdvanced} from './dialogs/pivot-dialogs';

interface AreaItem {
  index: number;
  position: number;
  name: string | null;
}

interface PivotInfo extends PivotAdvanced {
  fields: {index: number; name: string; checked: boolean}[];
  rows: AreaItem[];
  columns: AreaItem[];
  filters: AreaItem[];
  values: AreaItem[];
  style: {name: string; rowHeaders: boolean; colHeaders: boolean; rowStripes: boolean; colStripes: boolean} | null;
  canExpand: boolean;
}

type Area = 'filters' | 'columns' | 'rows' | 'values';

const AREAS: {key: Area; label: MessageDescriptor; add: string; moveTo: string; move: string}[] = [
  {key: 'filters', label: message('Filters'), add: 'addPage', moveTo: 'toPage', move: 'movePage'},
  {key: 'columns', label: message('Columns'), add: 'addCol', moveTo: 'toCol', move: 'moveCol'},
  {key: 'rows', label: message('Rows'), add: 'addRow', moveTo: 'toRow', move: 'moveRow'},
  {key: 'values', label: message('Values'), add: 'addData', moveTo: 'toData', move: 'moveData'},
];

interface Drag {
  index: number;
  from: Area | 'list';
  position: number;
}

function Group({title, children}: {title: ReactNode; children: ReactNode}) {
  return (
    <section className="flex flex-col gap-8 border-t border-divider px-18 py-14">
      <h3 className="text-xs font-semibold uppercase text-muted">{title}</h3>
      {children}
    </section>
  );
}

export function PivotPanel() {
  const engine = useEngine();
  const {trans} = useTrans();
  const editable = useEditorMode() !== 'view';
  const pivotName = usePivotName();
  const [info, setInfo] = useState<PivotInfo | null>(null);
  const [query, setQuery] = useState('');
  const [styles, setStyles] = useState<{name: string; label: string; image: string}[]>([]);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [over, setOver] = useState<Area | null>(null);

  const reload = useCallback(() => {
    void engine.client.host<PivotInfo | null>('cellPivotInfo').then(setInfo);
  }, [engine]);

  useEffect(() => {
    reload();
    const off = engine.store.subscribe('asc_onSelectionChanged', reload);
    return off;
  }, [engine, reload, pivotName]);

  useEffect(() => {
    if (pivotName === null) return;
    void engine.client.host<{name: string; label: string; image: string}[]>('cellPivotStyles').then(setStyles);
  }, [engine, pivotName, info?.style?.rowHeaders, info?.style?.colHeaders, info?.style?.rowStripes, info?.style?.colStripes]);

  const act = async (action: string, ...args: unknown[]) => {
    await engine.client.host('cellPivotAction', action, ...args);
    reload();
  };

  const set = async (values: Record<string, unknown>) => {
    await engine.client.host('cellPivotSet', values);
    reload();
  };

  if (!info) {
    return (
      <>
        <PanelHeader title={<Trans message="Pivot table" />} />
        <p className="px-18 py-20 text-sm text-muted">
          <Trans message="Select a cell inside a pivot table to edit its fields." />
        </p>
      </>
    );
  }

  const disabled = !editable;
  const fields = info.fields.filter(field => !query || field.name.toLowerCase().includes(query.toLowerCase()));

  const itemMenu = (area: (typeof AREAS)[number], item: AreaItem, length: number): ActionItem[] => {
    const isValues = item.index === -2;
    const items: ActionItem[] = [];
    if (item.position > 0) items.push({key: 'up', label: message('Move up')}, {key: 'first', label: message('Move to the beginning')});
    if (item.position < length - 1) items.push({key: 'down', label: message('Move down')}, {key: 'last', label: message('Move to the end')});
    AREAS.filter(other => other.key !== area.key && !(isValues && (other.key === 'filters' || other.key === 'values'))).forEach((other, i) =>
      items.push({key: `to:${other.key}`, label: message('Move to :area', {values: {area: trans(other.label)}}), dividerBefore: i === 0 && items.length > 0}),
    );
    items.push({key: 'remove', label: message('Remove field'), dividerBefore: true});
    if (!isValues) items.push({key: 'settings', label: area.key === 'values' ? message('Value field settings…') : message('Field settings…')});
    return items;
  };

  const onItemMenu = async (area: (typeof AREAS)[number], item: AreaItem, length: number, key: string) => {
    const dataIndex = area.key === 'values' ? item.position : undefined;
    if (key === 'up') await act(area.move, item.position, item.position - 1);
    if (key === 'down') await act(area.move, item.position, item.position + 1);
    if (key === 'first') await act(area.move, item.position, 0);
    if (key === 'last') await act(area.move, item.position, length - 1);
    if (key.startsWith('to:')) await act(AREAS.find(other => other.key === key.slice(3))!.moveTo, item.index, dataIndex, undefined);
    if (key === 'remove') await (area.key === 'values' ? act('removeData', item.index, item.position) : act('removeNoData', item.index));
    if (key === 'settings') {
      if (area.key === 'values') await openEngineDialog(engine, ValueFieldDialog, {position: item.position});
      else await openEngineDialog(engine, PivotFieldDialog, {index: item.index});
      reload();
    }
  };

  const drop = async (area: (typeof AREAS)[number], position: number | undefined, event: DragEvent) => {
    event.preventDefault();
    setOver(null);
    const current = drag;
    setDrag(null);
    if (!current || disabled) return;
    if (current.index === -2 && (area.key === 'filters' || area.key === 'values')) return;
    if (current.from === 'list') await act(area.add, current.index, position);
    else if (current.from === area.key) {
      const length = info[area.key].length;
      const to = position === undefined ? length - 1 : position !== 0 && current.position < position ? position - 1 : position;
      await act(area.move, current.position, to);
    } else await act(area.moveTo, current.index, current.from === 'values' ? current.position : undefined, position);
  };

  const dropToList = async (event: DragEvent) => {
    event.preventDefault();
    const current = drag;
    setDrag(null);
    if (!current || current.from === 'list' || disabled) return;
    if (current.from === 'values') await act('removeData', current.index, current.position);
    else await act('removeNoData', current.index);
  };

  const grandTotals = info.rowGrandTotals && info.colGrandTotals ? 'both' : info.colGrandTotals ? 'rows' : info.rowGrandTotals ? 'columns' : 'off';

  return (
    <>
      <PanelHeader
        title={<Trans message="Pivot table" />}
        meta={info.name}
        actions={
          <>
            <Tooltip label={<Trans message="Refresh" />}>
              <IconButton size="xs" aria-label={trans(message('Refresh'))} disabled={disabled} onClick={() => void act('refresh')}>
                <RefreshLineIcon size="sm" />
              </IconButton>
            </Tooltip>
            <Tooltip label={<Trans message="Select the whole table" />}>
              <IconButton size="xs" aria-label={trans(message('Select the whole table'))} onClick={() => void act('select')}>
                <SelectAllIcon size="sm" />
              </IconButton>
            </Tooltip>
            <Tooltip label={<Trans message="Pivot table settings" />}>
              <IconButton
                size="xs"
                aria-label={trans(message('Pivot table settings'))}
                disabled={disabled}
                onClick={() =>
                  void openEngineDialog(engine, PivotAdvancedDialog, {
                    initial: {
                      name: info.name,
                      rowGrandTotals: info.rowGrandTotals,
                      colGrandTotals: info.colGrandTotals,
                      pageOverThenDown: info.pageOverThenDown,
                      pageWrap: info.pageWrap,
                      showHeaders: info.showHeaders,
                      autoFormatting: info.autoFormatting,
                      dataRef: info.dataRef,
                      title: info.title,
                      description: info.description,
                    },
                  }).then(reload)
                }
              >
                <SettingsIcon size="sm" />
              </IconButton>
            </Tooltip>
          </>
        }
      />
      <div className="flex flex-col gap-8 px-18 py-14" onDragOver={event => drag && drag.from !== 'list' && event.preventDefault()} onDrop={event => void dropToList(event)}>
        <SearchField size="sm" value={query} placeholder={trans(message('Search fields'))} onChange={setQuery} />
        <div className="docs-scrollbar flex max-h-[220px] flex-col overflow-y-auto">
          {fields.map(field => (
            <label
              key={field.index}
              draggable={!disabled}
              onDragStart={() => setDrag({index: field.index, from: 'list', position: -1})}
              className="flex h-32 cursor-grab items-center gap-8 rounded-lg px-6 text-sm hover:bg-hover"
            >
              <Checkbox size="sm" disabled={disabled} checked={field.checked} onChange={event => void act(event.target.checked ? 'add' : 'remove', field.index)} />
              <span className="truncate">{field.name}</span>
            </label>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-8 border-t border-divider px-18 py-14">
        {AREAS.map(area => {
          const list = info[area.key];
          return (
            <div
              key={area.key}
              className={clsx('flex min-h-[88px] flex-col gap-4 rounded-xl border border-dashed p-6', over === area.key ? 'border-primary bg-primary/5' : 'border-divider')}
              onDragOver={event => {
                event.preventDefault();
                setOver(area.key);
              }}
              onDragLeave={() => setOver(null)}
              onDrop={event => void drop(area, undefined, event)}
            >
              <span className="px-4 text-xs font-medium text-muted">
                <Trans {...area.label} />
              </span>
              {list.map(item => (
                <div
                  key={`${item.index}-${item.position}`}
                  draggable={!disabled}
                  onDragStart={event => {
                    event.stopPropagation();
                    setDrag({index: item.index, from: area.key, position: item.position});
                  }}
                  onDragOver={event => event.preventDefault()}
                  onDrop={event => {
                    event.stopPropagation();
                    void drop(area, item.position, event);
                  }}
                  className="flex h-30 cursor-grab items-center gap-4 rounded-lg bg-alt pl-8 pr-2 text-sm"
                >
                  <span className="min-w-0 flex-auto truncate">{item.name ?? <Trans message="Values" />}</span>
                  {!disabled && (
                    <ActionMenuButton items={itemMenu(area, item, list.length)} onSelect={key => void onItemMenu(area, item, list.length, key)}>
                      <IconButton size="2xs" aria-label={trans(message('Field menu'))}>
                        <MoreVertIcon size="xs" />
                      </IconButton>
                    </ActionMenuButton>
                  )}
                </div>
              ))}
            </div>
          );
        })}
      </div>
      <Group title={<Trans message="Layout" />}>
        <div className="grid grid-cols-2 gap-8">
          <Select size="sm" label={<Trans message="Report layout" />} disabled={disabled} placeholder={<Trans message="Choose" />} onSelectionChange={(next: PrimitiveValue) => void set(next === 'compact' ? {compact: true, outline: true} : next === 'outline' ? {compact: false, outline: true} : {compact: false, outline: false})}>
            <Option value="compact">
              <Trans message="Compact form" />
            </Option>
            <Option value="outline">
              <Trans message="Outline form" />
            </Option>
            <Option value="tabular">
              <Trans message="Tabular form" />
            </Option>
          </Select>
          <Select size="sm" label={<Trans message="Item labels" />} disabled={disabled} placeholder={<Trans message="Choose" />} onSelectionChange={(next: PrimitiveValue) => void set({fillDownLabels: next === 'repeat'})}>
            <Option value="repeat">
              <Trans message="Repeat all item labels" />
            </Option>
            <Option value="once">
              <Trans message="Do not repeat item labels" />
            </Option>
          </Select>
          <Select size="sm" label={<Trans message="Subtotals" />} disabled={disabled} placeholder={<Trans message="Choose" />} onSelectionChange={(next: PrimitiveValue) => void set(next === 'off' ? {defaultSubtotal: false} : {defaultSubtotal: true, subtotalTop: next === 'top'})}>
            <Option value="off">
              <Trans message="Do not show subtotals" />
            </Option>
            <Option value="bottom">
              <Trans message="At the bottom of each group" />
            </Option>
            <Option value="top">
              <Trans message="At the top of each group" />
            </Option>
          </Select>
          <Select size="sm" label={<Trans message="Grand totals" />} disabled={disabled} selectedValue={grandTotals} onSelectionChange={(next: PrimitiveValue) => void set({colGrandTotals: next === 'both' || next === 'rows', rowGrandTotals: next === 'both' || next === 'columns'})}>
            <Option value="off">
              <Trans message="Off for rows and columns" />
            </Option>
            <Option value="both">
              <Trans message="On for rows and columns" />
            </Option>
            <Option value="rows">
              <Trans message="On for rows only" />
            </Option>
            <Option value="columns">
              <Trans message="On for columns only" />
            </Option>
          </Select>
          <Select size="sm" label={<Trans message="Blank rows" />} disabled={disabled} placeholder={<Trans message="Choose" />} onSelectionChange={(next: PrimitiveValue) => void set({insertBlankRow: next === 'insert'})}>
            <Option value="insert">
              <Trans message="Insert a blank row after each item" />
            </Option>
            <Option value="remove">
              <Trans message="Remove the blank rows" />
            </Option>
          </Select>
        </div>
        <div className="flex flex-wrap gap-8">
          <Button variant="outline" size="xs" disabled={disabled || !info.canExpand} onClick={() => void act('expand', true, true)}>
            <Trans message="Expand entire field" />
          </Button>
          <Button variant="outline" size="xs" disabled={disabled || !info.canExpand} onClick={() => void act('expand', true, false)}>
            <Trans message="Collapse entire field" />
          </Button>
          <Button variant="outline" size="xs" disabled={disabled} onClick={() => void act('refreshAll')}>
            <Trans message="Refresh all pivot tables" />
          </Button>
        </div>
      </Group>
      {info.style && (
        <Group title={<Trans message="Style" />}>
          <div className="grid grid-cols-2 gap-8">
            {(
              [
                ['rowHeaders', message('Row headers')],
                ['colHeaders', message('Column headers')],
                ['rowStripes', message('Banded rows')],
                ['colStripes', message('Banded columns')],
              ] as const
            ).map(([key, label]) => (
              <Checkbox
                key={key}
                size="sm"
                disabled={disabled}
                checked={info.style![key]}
                onChange={event => void engine.client.host('cellPivotStyle', key, event.target.checked).then(reload)}
              >
                <Trans {...label} />
              </Checkbox>
            ))}
          </div>
          <div className="grid grid-cols-4 gap-6">
            {styles.map(style => (
              <Tooltip key={style.name} label={style.label}>
                <button
                  type="button"
                  disabled={disabled}
                  aria-label={style.label}
                  className={clsx('overflow-hidden rounded-lg border p-2', info.style?.name === style.name ? 'border-primary ring-2 ring-primary/30' : 'border-divider hover:border-muted')}
                  onClick={() => void engine.client.host('cellPivotStyle', 'name', style.name).then(reload)}
                >
                  <img src={style.image} alt="" className="block w-full" />
                </button>
              </Tooltip>
            ))}
          </div>
        </Group>
      )}
    </>
  );
}
