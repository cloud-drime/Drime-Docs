import React, {useEffect, useMemo, useState} from 'react';
import {Button, Checkbox, Option, PillTabs, type PrimitiveValue, Select, TextField, useDialogContext} from '../../../../ui';
import {message, MessageDescriptor, Trans, useTrans} from '../../../../i18n';
import {ColorButton} from '../../../../shell/color/color-button';
import {useEngine} from '../../../../engine/engine-context';
import {openEngineDialog, TabPane} from '../../../../shell/engine-dialog';
import {PlainControl, PlainListItem, SdtAppearance, SdtLock, SdtType, toHex, toRgb, TWIPS_PER_CM} from '../asc';
import {CancelButton, Label, LanguageSelect, NumberInput, PickList, PrimaryButton, RefsDialog} from '../ui';

type Tab = 'general' | 'lock' | 'list' | 'date' | 'checkbox' | 'field' | 'additional';

export function ControlSettingsDialog({control, lang}: {control: PlainControl; lang: number}) {
  const engine = useEngine();
  const {close} = useDialogContext();
  const {trans} = useTrans();
  const type = control.specificType;
  const isList = type === SdtType.ComboBox || type === SdtType.DropDownList;
  const isDate = type === SdtType.DateTime;
  const isCheck = type === SdtType.CheckBox;
  const isRadio = isCheck && !!control.form && typeof control.checkbox?.groupKey === 'string';
  const hideGeneralPlaceholder = (isCheck || type === SdtType.Picture) && !control.form;

  const [tab, setTab] = useState<Tab>('general');
  const [alias, setAlias] = useState(control.alias);
  const [tag, setTag] = useState(control.tag);
  const [placeholder, setPlaceholder] = useState(control.placeholder);
  const [temporary, setTemporary] = useState(control.temporary);
  const [appearance, setAppearance] = useState<number>(control.appearance ?? SdtAppearance.Frame);
  const [color, setColor] = useState<string | null>(toHex(control.color));
  const [lockDelete, setLockDelete] = useState(control.lock === SdtLock.SdtContentLocked || control.lock === SdtLock.SdtLocked);
  const [lockEdit, setLockEdit] = useState(control.lock === SdtLock.SdtContentLocked || control.lock === SdtLock.ContentLocked);

  const [items, setItems] = useState<PlainListItem[]>(control.list ?? []);
  const [selectedItem, setSelectedItem] = useState<number | null>(null);

  const [dateLang, setDateLang] = useState(control.date?.lang || lang);
  const [dateFormat, setDateFormat] = useState(control.date?.format ?? '');
  const [formats, setFormats] = useState<{format: string; value: string}[]>([]);

  const [checkedSymbol, setCheckedSymbol] = useState({code: control.checkbox?.checkedSymbol ?? 0, font: control.checkbox?.checkedFont ?? ''});
  const [uncheckedSymbol, setUncheckedSymbol] = useState({code: control.checkbox?.uncheckedSymbol ?? 0, font: control.checkbox?.uncheckedFont ?? ''});
  const [symbolsChanged, setSymbolsChanged] = useState(false);

  const [key, setKey] = useState(control.form?.key ?? '');
  const [label, setLabel] = useState(control.form?.label ?? '');
  const [helpText, setHelpText] = useState(control.form?.helpText ?? '');
  const [helpChanged, setHelpChanged] = useState(false);
  const [required, setRequired] = useState(!!control.form?.required);
  const [groupKey, setGroupKey] = useState(control.checkbox?.groupKey ?? '');

  const text = control.text;
  const [placeholderSymbol, setPlaceholderSymbol] = useState({code: text?.placeholderSymbol ?? 0, font: text?.placeholderFont ?? ''});
  const [placeholderChanged, setPlaceholderChanged] = useState(false);
  const [comb, setComb] = useState(!!text?.comb);
  const [limit, setLimit] = useState(typeof text?.maxChars === 'number' && text.maxChars >= 0);
  const [maxChars, setMaxChars] = useState(typeof text?.maxChars === 'number' && text.maxChars >= 0 ? text.maxChars : 10);
  const [widthText, setWidthText] = useState(text?.width ? (text.width / TWIPS_PER_CM).toFixed(2) : '');

  useEffect(() => {
    if (!isDate) return;
    let cancelled = false;
    void engine.client.host<{format: string; value: string}[]>('refsControlDateFormats', dateLang).then(list => {
      if (!cancelled) setFormats(list ?? []);
    });
    return () => {
      cancelled = true;
    };
  }, [engine, isDate, dateLang]);

  const tabs: {key: Tab; label: React.ReactNode}[] = [
    {key: 'general', label: <Trans message="General" />},
    {key: 'lock', label: <Trans message="Locking" />},
  ];
  if (isList) tabs.push({key: 'list', label: type === SdtType.ComboBox ? <Trans message="Combo box" /> : <Trans message="Dropdown list" />});
  if (isDate) tabs.push({key: 'date', label: <Trans message="Date format" />});
  if (isCheck) tabs.push({key: 'checkbox', label: isRadio ? <Trans message="Radio button" /> : <Trans message="Checkbox" />});
  if (text) tabs.push({key: 'field', label: <Trans message="Text field" />});
  if (control.form) tabs.push({key: 'additional', label: <Trans message="Additional" />});

  const apply = async () => {
    const widthCm = parseFloat(widthText.replace(',', '.'));
    await engine.client.host(
      'refsControlApply',
      {
        specificType: type,
        alias,
        tag,
        placeholder,
        appearance,
        color: color ? toRgb(color) : null,
        temporary,
        lockDelete,
        lockEdit,
        list: isList ? items : undefined,
        date: isDate ? {format: dateFormat, lang: dateLang} : undefined,
        checkbox: isCheck
          ? {
              changed: symbolsChanged,
              checkedSymbol: checkedSymbol.code,
              checkedFont: checkedSymbol.font,
              uncheckedSymbol: uncheckedSymbol.code,
              uncheckedFont: uncheckedSymbol.font,
              groupKey: isRadio ? groupKey : undefined,
            }
          : undefined,
        form: control.form ? {key, label, helpText, helpChanged, required} : undefined,
        text: text
          ? {
              width: widthCm > 0 ? Math.round(widthCm * TWIPS_PER_CM) : 0,
              placeholderSymbol: placeholderSymbol.code,
              placeholderFont: placeholderSymbol.font,
              placeholderChanged,
              comb,
              limit,
              maxChars,
            }
          : undefined,
      },
      control.id,
    );
    close(true);
  };

  const applyToAll = () => {
    void engine.client.host('refsControlApplyAll', appearance, color ? toRgb(color) : null);
  };

  const editSymbol = async (current: {code: number; font: string}, onDone: (value: {code: number; font: string}) => void) => {
    const result = await openEngineDialog<SymbolDialogProps, {code: number; font: string}>(engine, SymbolDialog, {code: current.code, font: current.font});
    if (result) onDone(result);
  };

  const addItem = async () => {
    const result = await openEngineDialog<ListItemDialogProps, PlainListItem>(engine, ListItemDialog, {existing: items});
    if (result) {
      setItems(all => [...all, result]);
      setSelectedItem(items.length);
    }
  };

  const editItem = async () => {
    if (selectedItem === null) return;
    const result = await openEngineDialog<ListItemDialogProps, PlainListItem>(engine, ListItemDialog, {
      existing: items.filter((_, index) => index !== selectedItem),
      item: items[selectedItem],
    });
    if (result) setItems(all => all.map((item, index) => (index === selectedItem ? result : item)));
  };

  const deleteItem = () => {
    if (selectedItem === null) return;
    const next = items.filter((_, index) => index !== selectedItem);
    setItems(next);
    setSelectedItem(next.length ? Math.min(selectedItem, next.length - 1) : null);
  };

  const moveItem = (delta: number) => {
    if (selectedItem === null) return;
    const target = selectedItem + delta;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    const [item] = next.splice(selectedItem, 1);
    next.splice(target, 0, item);
    setItems(next);
    setSelectedItem(target);
  };

  return (
    <RefsDialog
      title={message('Content control settings')}
      size="lg"
      bodyClassName="flex flex-col gap-14"
      footer={
        <>
          <CancelButton />
          <PrimaryButton label={message('OK')} onClick={apply} />
        </>
      }
    >
      <PillTabs size="sm" value={tab} onChange={setTab} items={tabs} />

      <div className="grid">
        <TabPane active={tab === 'general'}>
          <div className="grid gap-12">
            <TextField autoFocus label={<Trans message="Title" />} value={alias} onChange={event => setAlias(event.target.value)} />
            {!hideGeneralPlaceholder && <TextField label={<Trans message="Placeholder" />} value={placeholder} onChange={event => setPlaceholder(event.target.value)} />}
            <TextField label={<Trans message="Tag" />} value={tag} onChange={event => setTag(event.target.value)} />
            <Checkbox checked={temporary} onChange={event => setTemporary(event.target.checked)}>
              <Trans message="Remove content control when contents are edited" />
            </Checkbox>
            <div className="flex items-end gap-10">
              <Select
                className="w-[180px]"
                label={<Trans message="Show as" />}
                selectedValue={appearance}
                onSelectionChange={(value: PrimitiveValue) => setAppearance(Number(value))}
              >
                <Option value={SdtAppearance.Frame}>
                  <Trans message="Bounding box" />
                </Option>
                <Option value={SdtAppearance.Hidden}>
                  <Trans message="None" />
                </Option>
              </Select>
              <div>
                <Label>
                  <Trans message="Color" />
                </Label>
                <ColorButton
                  value={color}
                  label={trans(message('Color'))}
                  empty={[{kind: 'auto', label: <Trans message="System" />, active: color === null, onPick: () => setColor(null)}]}
                  onChange={hex => setColor(hex)}
                />
              </div>
              <Button variant="outline" className="!h-42" onClick={applyToAll}>
                <Trans message="Apply to all" />
              </Button>
            </div>
          </div>
        </TabPane>

        <TabPane active={tab === 'lock'}>
          <div className="flex flex-col gap-10">
            <Checkbox checked={lockDelete} onChange={event => setLockDelete(event.target.checked)}>
              <Trans message="Content control cannot be deleted" />
            </Checkbox>
            <Checkbox checked={lockEdit} onChange={event => setLockEdit(event.target.checked)}>
              <Trans message="Contents cannot be edited" />
            </Checkbox>
          </div>
        </TabPane>

        {isList && (
        <TabPane active={tab === 'list'}>
          <div className="flex gap-12">
            <div className="min-w-0 flex-auto">
              <PickList
                height={200}
                items={items.map((item, index) => ({key: index, label: `${item.name} (${item.value})`}))}
                selected={selectedItem}
                onSelect={setSelectedItem}
                onActivate={() => void editItem()}
                renderItem={item => (
                  <span className="flex items-center justify-between gap-12">
                    <span className="truncate">{items[item.key as number].name}</span>
                    <span className="truncate text-muted">{items[item.key as number].value}</span>
                  </span>
                )}
              />
            </div>
            <div className="flex w-[108px] flex-shrink-0 flex-col gap-6">
              <Button variant="flat" color="chip" onClick={() => void addItem()}>
                <Trans message="Add" />
              </Button>
              <Button variant="text" disabled={selectedItem === null} onClick={() => void editItem()}>
                <Trans message="Edit" />
              </Button>
              <Button variant="text" disabled={selectedItem === null} onClick={deleteItem}>
                <Trans message="Delete" />
              </Button>
              <Button variant="text" disabled={selectedItem === null || selectedItem === 0} onClick={() => moveItem(-1)}>
                <Trans message="Up" />
              </Button>
              <Button variant="text" disabled={selectedItem === null || selectedItem === items.length - 1} onClick={() => moveItem(1)}>
                <Trans message="Down" />
              </Button>
            </div>
          </div>
        </TabPane>
        )}

        {isDate && (
        <TabPane active={tab === 'date'}>
          <div className="flex flex-col gap-12">
            <TextField label={<Trans message="Display the date like this" />} value={dateFormat} onChange={event => setDateFormat(event.target.value)} />
            <PickList height={140} items={formats.map(item => ({key: item.format, label: item.value}))} selected={dateFormat} onSelect={setDateFormat} />
            <LanguageSelect value={dateLang} onChange={setDateLang} label={<Trans message="Language" />} />
          </div>
        </TabPane>
        )}

        {isCheck && (
        <TabPane active={tab === 'checkbox'}>
          <div className="grid grid-cols-2 gap-12">
            <SymbolButton
              label={message('Checked symbol')}
              symbol={checkedSymbol}
              onClick={() =>
                void editSymbol(checkedSymbol, value => {
                  setCheckedSymbol(value);
                  setSymbolsChanged(true);
                })
              }
            />
            <SymbolButton
              label={message('Unchecked symbol')}
              symbol={uncheckedSymbol}
              onClick={() =>
                void editSymbol(uncheckedSymbol, value => {
                  setUncheckedSymbol(value);
                  setSymbolsChanged(true);
                })
              }
            />
          </div>
        </TabPane>
        )}

        {!!text && (
        <TabPane active={tab === 'field'}>
          <div className="flex flex-col gap-12">
            <Checkbox
              checked={comb}
              onChange={event => {
                setComb(event.target.checked);
                if (event.target.checked) setLimit(true);
              }}
            >
              <Trans message="Comb of characters" />
            </Checkbox>
            <SymbolButton
              label={message('Placeholder symbol')}
              symbol={placeholderSymbol}
              disabled={!comb}
              onClick={() =>
                void editSymbol(placeholderSymbol, value => {
                  setPlaceholderSymbol(value);
                  setPlaceholderChanged(true);
                })
              }
            />
            <TextField label={<Trans message="Width" />} disabled={!comb} endAdornment={<span className="text-xs text-muted">cm</span>} value={widthText} onChange={event => setWidthText(event.target.value)} />
            <div className="flex items-end gap-10">
              <Checkbox checked={limit} onChange={event => setLimit(event.target.checked)}>
                <Trans message="Character limit" />
              </Checkbox>
              <NumberInput value={maxChars} min={1} max={1000000} disabled={!limit} onChange={setMaxChars} ariaLabel={trans(message('Character limit'))} />
            </div>
          </div>
        </TabPane>
        )}

        {!!control.form && (
        <TabPane active={tab === 'additional'}>
          <div className="grid gap-12">
            <TextField label={<Trans message="Key" />} value={key} onChange={event => setKey(event.target.value)} />
            {isRadio && <TextField label={<Trans message="Group key" />} value={groupKey} onChange={event => setGroupKey(event.target.value)} />}
            <TextField label={<Trans message="Label" />} value={label} onChange={event => setLabel(event.target.value)} />
            <TextField
              inputElementType="textarea"
              rows={3}
              label={<Trans message="Help text" />}
              value={helpText}
              onChange={event => {
                setHelpText(event.target.value);
                setHelpChanged(true);
              }}
            />
            <Checkbox checked={required} onChange={event => setRequired(event.target.checked)}>
              <Trans message="Required" />
            </Checkbox>
          </div>
        </TabPane>
        )}
      </div>
    </RefsDialog>
  );
}

function SymbolButton({label, symbol, onClick, disabled}: {label: MessageDescriptor; symbol: {code: number; font: string}; onClick: () => void; disabled?: boolean}) {
  return (
    <div>
      <Label>
        <Trans {...label} />
      </Label>
      <button
        type="button"
        disabled={disabled}
        onClick={onClick}
        className="flex h-42 w-full items-center justify-center rounded-xl bg-chip text-lg enabled:hover:bg-hover disabled:opacity-40"
        style={{fontFamily: symbol.font || undefined}}
      >
        {symbol.code ? String.fromCodePoint(symbol.code) : ''}
      </button>
    </div>
  );
}

interface SymbolDialogProps {
  code: number;
  font: string;
}

const COMMON_SYMBOLS = [
  0x2610, 0x2611, 0x2612, 0x2713, 0x2714, 0x2715, 0x2716, 0x2717, 0x2718, 0x25a0, 0x25a1, 0x25cf, 0x25cb, 0x25c9, 0x25ce, 0x25c6, 0x25c7, 0x2605, 0x2606, 0x2022, 0x25aa, 0x25ab, 0x2013, 0x2014, 0x005f,
];

function SymbolDialog({code: initialCode, font: initialFont}: SymbolDialogProps) {
  const {close} = useDialogContext();
  const [code, setCode] = useState(initialCode || 0x2612);
  const [font, setFont] = useState(initialFont || 'MS Gothic');
  const [hex, setHex] = useState((initialCode || 0x2612).toString(16).toUpperCase());

  const pick = (next: number) => {
    setCode(next);
    setHex(next.toString(16).toUpperCase());
  };

  return (
    <RefsDialog
      title={message('Symbol')}
      size="sm"
      bodyClassName="flex flex-col gap-14"
      footer={
        <>
          <CancelButton />
          <PrimaryButton label={message('OK')} onClick={() => close({code, font})} />
        </>
      }
    >
      <div className="grid grid-cols-2 gap-10">
        <TextField label={<Trans message="Font" />} value={font} onChange={event => setFont(event.target.value)} />
        <TextField
          label={<Trans message="Unicode (hex)" />}
          value={hex}
          onChange={event => {
            const value = event.target.value.replace(/[^0-9a-fA-F]/g, '').slice(0, 6);
            setHex(value.toUpperCase());
            const parsed = parseInt(value, 16);
            if (parsed && parsed <= 0x10ffff) setCode(parsed);
          }}
        />
      </div>
      <div className="grid grid-cols-[repeat(10,_minmax(0,_1fr))] gap-4">
        {COMMON_SYMBOLS.map(symbol => (
          <button
            key={symbol}
            type="button"
            className={`flex h-34 items-center justify-center rounded-lg text-lg ${symbol === code ? 'bg-selected' : 'hover:bg-hover'}`}
            style={{fontFamily: font}}
            onClick={() => pick(symbol)}
          >
            {String.fromCodePoint(symbol)}
          </button>
        ))}
      </div>
      <div className="flex h-[60px] items-center justify-center rounded-lg bg-chip text-3xl" style={{fontFamily: font}}>
        {String.fromCodePoint(code)}
      </div>
    </RefsDialog>
  );
}

interface ListItemDialogProps {
  existing: PlainListItem[];
  item?: PlainListItem;
}

function ListItemDialog({existing, item}: ListItemDialogProps) {
  const {close} = useDialogContext();
  const {trans} = useTrans();
  const [name, setName] = useState(item?.name ?? '');
  const [value, setValue] = useState(item?.value ?? '');
  const [mirror, setMirror] = useState<'name' | 'value' | null | undefined>(item ? null : undefined);
  const [nameError, setNameError] = useState<string | undefined>();
  const [valueError, setValueError] = useState<string | undefined>();
  const others = useMemo(() => existing.map(entry => entry.value), [existing]);

  const apply = () => {
    if (!name) {
      setNameError(trans(message('The name must not be empty.')));
      return;
    }
    if (value !== '' && others.includes(value)) {
      setValueError(trans(message('This value is already in the list.')));
      return;
    }
    close({name, value: value === '' ? name : value});
  };

  return (
    <RefsDialog
      title={message('Add item')}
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
        maxLength={256}
        label={<Trans message="Display name" />}
        value={name}
        errorMessage={nameError}
        onChange={event => {
          const next = event.target.value;
          setNameError(undefined);
          setName(next);
          if (mirror === undefined && name === value) setMirror('name');
          if (mirror === 'name' || (mirror === undefined && name === value)) setValue(next);
          else if (mirror === 'value') setMirror(null);
        }}
      />
      <TextField
        maxLength={256}
        label={<Trans message="Value" />}
        value={value}
        errorMessage={valueError}
        onChange={event => {
          const next = event.target.value;
          setValueError(undefined);
          setValue(next);
          if (mirror === undefined && name === value) setMirror('value');
          if (mirror === 'value' || (mirror === undefined && name === value)) setName(next);
          else if (mirror === 'name') setMirror(null);
        }}
      />
    </RefsDialog>
  );
}
