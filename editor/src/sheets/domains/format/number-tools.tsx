import {Fragment, useEffect, useState} from 'react';
import {message, type MessageDescriptor, Trans} from '../../../i18n';
import {MenuDivider} from '../../../ui';
import {useEngine, useEngineValue, type EngineHandle} from '../../../engine/engine-context';
import {OptionRow} from '../../../shell/menus/option-row';
import {ToolButton, ToolDropdown} from '../../../shell/toolbar/toolbar-kit';
import {lazyModule} from '../../../shell/deferred';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {useCanFormatCells, useCellFormat} from './state';
import type {NumberFormatResult} from './number-format-dialog';

export const numberFormatDialog = lazyModule(() => import('./number-format-dialog'));

interface NumberFormatItem {
  id: string;
  type: number;
  format: string;
  example: string;
}

interface CurrencyItem {
  lcid: number;
  format: string;
  example: string;
}

const LABELS: Record<string, MessageDescriptor> = {
  general: message('General'),
  text: message('Text'),
  number: message('Number'),
  percent: message('Percentage'),
  scientific: message('Scientific'),
  fraction: message('Fraction'),
  currency: message('Currency'),
  accounting: message('Accounting'),
  time: message('Time'),
  'short-date': message('Short date'),
  'long-date': message('Long date'),
  'date-time': message('Date and time'),
};

const GROUPS = [['general', 'text'], ['number', 'percent', 'scientific', 'fraction'], ['currency', 'accounting'], ['time', 'short-date', 'long-date', 'date-time']];

const TYPE_LABELS: Record<number, MessageDescriptor> = {
  0: message('General'),
  1: message('Number'),
  2: message('Scientific'),
  3: message('Accounting'),
  4: message('Currency'),
  5: message('Date'),
  7: message('Time'),
  8: message('Percentage'),
  9: message('Fraction'),
  10: message('Text'),
  11: message('Custom'),
};

const CURRENCY_LABELS: Record<number, MessageDescriptor> = {
  0x0409: message('Dollar'),
  0x0407: message('Euro'),
  0x0809: message('Pound'),
  0x0419: message('Ruble'),
  0x0411: message('Yen'),
};

function useNumberFormats() {
  const engine = useEngine();
  const ready = useEngineValue('cell:format', args => !!args[0], false);
  const [list, setList] = useState<NumberFormatItem[]>([]);
  useEffect(() => {
    if (!ready) return;
    let live = true;
    void engine.client.host<NumberFormatItem[]>('cellNumberFormats').then(items => live && setList(items ?? []));
    return () => {
      live = false;
    };
  }, [engine, ready]);
  return list;
}

function matches(item: NumberFormatItem, format: string, type: number | null) {
  if (item.format === format) return true;
  if (item.id === 'general') return type === 0 && format === 'General';
  if (item.id === 'text') return type === 10;
  return false;
}

export async function openNumberFormatDialog(engine: EngineHandle, preset?: {type: number}) {
  const {NumberFormatDialog} = await numberFormatDialog();
  const result = await openEngineDialog<{preset?: {type: number}}, NumberFormatResult>(engine, NumberFormatDialog, {preset});
  if (result?.format) await engine.client.host('cellApplyFormat', result.format);
}

export function NumberFormatRows({close}: {close: () => void}) {
  const engine = useEngine();
  const list = useNumberFormats();
  const current = useCellFormat(format => format.numFormat, '');
  const type = useCellFormat(format => format.numType, null);
  const enabled = useCanFormatCells();
  const byId = new Map(list.map(item => [item.id, item]));
  return (
    <div className="min-w-[300px]">
      {GROUPS.map((group, index) => (
        <Fragment key={group[0]}>
          {index > 0 && <MenuDivider />}
          {group.map(id => {
            const item = byId.get(id);
            return (
              <OptionRow
                key={id}
                label={<Trans {...LABELS[id]} />}
                shortcut={item?.example || undefined}
                checked={!!item && matches(item, current, type)}
                disabled={!enabled || !item}
                dataValue={id}
                onSelect={() => {
                  close();
                  if (item) void engine.client.host('cellApplyFormat', item.format);
                }}
              />
            );
          })}
        </Fragment>
      ))}
      <MenuDivider />
      <OptionRow
        label={<Trans message="Custom number format" />}
        disabled={!enabled}
        dataValue="custom"
        onSelect={() => {
          close();
          void openNumberFormatDialog(engine);
        }}
      />
    </div>
  );
}

export function NumberFormatControl() {
  const list = useNumberFormats();
  const current = useCellFormat(format => format.numFormat, 'General');
  const type = useCellFormat(format => format.numType, 0);
  const found = list.find(item => matches(item, current, type));
  const label = found ? LABELS[found.id] : TYPE_LABELS[type ?? 0] ?? TYPE_LABELS[11];
  return (
    <ToolDropdown
      label={<Trans message="Number format" />}
      name="number-format"
      disabled={!useCanFormatCells()}
      triggerClassName="w-[104px] justify-between"
      trigger={
        <span className="min-w-0 truncate text-left text-sm">
          <Trans {...label} />
        </span>
      }
    >
      {close => <NumberFormatRows close={close} />}
    </ToolDropdown>
  );
}

export function CurrencyControl() {
  const engine = useEngine();
  const enabled = useCanFormatCells();
  const current = useCellFormat(format => format.numFormat, '');
  const [items, setItems] = useState<CurrencyItem[]>([]);
  return (
    <div className="flex items-center">
      <ToolButton id="format.currency" />
      <ToolDropdown
        label={<Trans message="Currency formats" />}
        name="currency"
        trigger={null}
        disabled={!enabled}
        width={260}
      >
        {close => (
          <CurrencyRows
            items={items}
            current={current}
            load={() => void engine.client.host<CurrencyItem[]>('cellCurrencies').then(list => setItems(list ?? []))}
            onPick={lcid => {
              close();
              void engine.client.host('cellApplyCurrency', lcid);
            }}
            onMore={() => {
              close();
              void openNumberFormatDialog(engine, {type: 3});
            }}
          />
        )}
      </ToolDropdown>
    </div>
  );
}

function CurrencyRows({items, current, load, onPick, onMore}: {items: CurrencyItem[]; current: string; load: () => void; onPick: (lcid: number) => void; onMore: () => void}) {
  useEffect(load, []);
  return (
    <>
      {items.map(item => (
        <OptionRow
          key={item.lcid}
          label={<Trans {...(CURRENCY_LABELS[item.lcid] ?? message('Currency'))} />}
          shortcut={item.example.trim()}
          checked={item.format === current}
          dataValue={String(item.lcid)}
          onSelect={() => onPick(item.lcid)}
        />
      ))}
      <MenuDivider />
      <OptionRow label={<Trans message="More formats" />} dataValue="more" onSelect={onMore} />
    </>
  );
}
