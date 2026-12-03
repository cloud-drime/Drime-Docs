import {type ClipboardEvent, type KeyboardEvent, useLayoutEffect, useRef, useState} from 'react';
import {DeleteIcon, PlusIcon, SelectionIcon} from '@drime-docs/icons';
import {message, Trans, useTrans} from '../../../../i18n';
import {Button, Checkbox, Dialog, DialogBody, DialogFooter, DialogHeader, IconButton, SegmentedControl, TextField, Tooltip, useDialogContext} from '../../../../ui';
import type {CommandContext} from '../../../../commands/command';
import {useEngine} from '../../../../engine/engine-context';
import {openEngineDialog, TabPanes} from '../../../../shell/engine-dialog';
import {pickRange, SELECTION_DIALOG} from '../../formula/range-picker';
import {type ValidationValues, V_TYPE} from '../validation';

interface DropdownDraft {
  source: 'items' | 'range';
  items: string[];
  range: string;
  reject: boolean;
}

interface ValidationOpen {
  status: string;
  props?: ValidationValues;
  separator?: string;
}

type DropdownResult = {action: 'save'} | {action: 'remove'} | {action: 'pick'; draft: DropdownDraft};

function draftOf(props: ValidationValues, separator: string): DropdownDraft {
  const formula = props.type === V_TYPE.list ? props.formula1.trim() : '';
  const range = formula.startsWith('=') || /^\$?[A-Z]+\$?\d+(:\$?[A-Z]+\$?\d+)?$/i.test(formula) || formula.includes('!');
  const items = !range && formula ? formula.replace(/^"|"$/g, '').split(separator).map(item => item.trim()) : [];
  return {source: range ? 'range' : 'items', items: items.length ? items : ['', ''], range: range ? formula : '', reject: props.type === V_TYPE.list ? props.showError : true};
}

function DropdownDialog({props, draft: initial, existing}: {props: ValidationValues; draft: DropdownDraft; existing: boolean}) {
  const {close} = useDialogContext();
  const engine = useEngine();
  const {trans} = useTrans();
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState<'empty' | 'range' | null>(null);
  const [caret, setCaret] = useState<{row: number; at: 'start' | 'end'} | null>(() => ({row: Math.max(0, initial.items.findIndex(item => !item)), at: 'end'}));
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const set = (change: Partial<DropdownDraft>) => {
    setError(null);
    setDraft(current => ({...current, ...change}));
  };

  useLayoutEffect(() => {
    if (!caret || draft.source !== 'items') return;
    const input = inputs.current[caret.row];
    if (!input) return;
    input.focus();
    const position = caret.at === 'end' ? input.value.length : 0;
    input.setSelectionRange(position, position);
    setCaret(null);
  }, [caret, draft.items.length, draft.source]);

  const editRow = (index: number, value: string) => set({items: draft.items.map((item, i) => (i === index ? value : item))});

  const insertRows = (index: number, rows: string[]) => {
    const next = [...draft.items];
    next.splice(index, 1, ...rows);
    set({items: next});
    setCaret({row: index + rows.length - 1, at: 'end'});
  };

  const removeRow = (index: number) => {
    if (draft.items.length <= 1) {
      set({items: ['']});
      setCaret({row: 0, at: 'end'});
      return;
    }
    set({items: draft.items.filter((_, i) => i !== index)});
    setCaret({row: Math.max(0, index - 1), at: 'end'});
  };

  const onRowKey = (event: KeyboardEvent<HTMLInputElement>, index: number) => {
    const input = event.currentTarget;
    const atStart = input.selectionStart === 0 && input.selectionEnd === 0;
    if (event.key === 'Enter') {
      event.preventDefault();
      if (index === draft.items.length - 1) {
        if (!input.value.trim()) return;
        set({items: [...draft.items, '']});
        setCaret({row: index + 1, at: 'end'});
      } else setCaret({row: index + 1, at: 'end'});
    } else if (event.key === 'Backspace' && !input.value && draft.items.length > 1) {
      event.preventDefault();
      removeRow(index);
    } else if (event.key === 'Backspace' && atStart && index > 0 && !draft.items[index - 1]) {
      event.preventDefault();
      set({items: draft.items.filter((_, i) => i !== index - 1)});
      setCaret({row: index - 1, at: 'start'});
    } else if (event.key === 'ArrowDown' && index < draft.items.length - 1) {
      event.preventDefault();
      setCaret({row: index + 1, at: 'end'});
    } else if (event.key === 'ArrowUp' && index > 0) {
      event.preventDefault();
      setCaret({row: index - 1, at: 'end'});
    }
  };

  const onRowPaste = (event: ClipboardEvent<HTMLInputElement>, index: number) => {
    const text = event.clipboardData.getData('text/plain');
    const parts = text.split(/\r?\n|\t|,/).map(part => part.trim()).filter(Boolean);
    if (parts.length < 2) return;
    event.preventDefault();
    const input = event.currentTarget;
    const before = input.value.slice(0, input.selectionStart ?? input.value.length);
    const after = input.value.slice(input.selectionEnd ?? input.value.length);
    const rows = [...parts];
    rows[0] = `${before}${rows[0]}`;
    rows[rows.length - 1] = `${rows[rows.length - 1]}${after}`;
    insertRows(index, rows);
  };

  const items = draft.items.map(item => item.trim().replace(/,/g, ' ')).filter(Boolean);

  const save = async () => {
    if (draft.source === 'items' && !items.length) return setError('empty');
    if (draft.source === 'range' && !draft.range.trim()) return setError('range');
    const values: ValidationValues = {
      ...props,
      type: V_TYPE.list,
      formula1: draft.source === 'items' ? items.join(',') : draft.range.trim().startsWith('=') ? draft.range.trim() : `=${draft.range.trim()}`,
      formula2: '',
      showDropDown: true,
      allowBlank: true,
      showError: draft.reject,
      errorStyle: 0,
    };
    const result = await engine.client.host<string>('cellValidationCheck', values, false);
    if (result !== 'No' && !result.startsWith('FormulaEvaluateError')) return setError(draft.source === 'items' ? 'empty' : 'range');
    await engine.client.host('cellValidationApply', values, false);
    close({action: 'save'} satisfies DropdownResult);
  };

  const addRow = () => {
    const blank = draft.items.findIndex(item => !item.trim());
    if (blank >= 0) return setCaret({row: blank, at: 'end'});
    set({items: [...draft.items, '']});
    setCaret({row: draft.items.length, at: 'end'});
  };

  const itemsPane = (
    <div className="flex flex-col gap-8">
      <div className="docs-scrollbar -mx-2 flex max-h-[232px] flex-col gap-6 overflow-y-auto px-2 py-2">
        {draft.items.map((item, index) => (
          <div key={index} className="flex items-center gap-6">
            <TextField
              inputRef={element => {
                inputs.current[index] = element;
              }}
              className="min-w-0 flex-auto"
              aria-label={trans(message('Item :number', {values: {number: index + 1}}))}
              placeholder={trans(message('Item :number', {values: {number: index + 1}}))}
              value={item}
              autoComplete="off"
              invalid={error === 'empty' && !items.length}
              onChange={event => editRow(index, event.target.value)}
              onKeyDown={event => onRowKey(event, index)}
              onPaste={event => onRowPaste(event, index)}
            />
            <Tooltip label={<Trans message="Remove item" />}>
              <IconButton size="sm" tabIndex={-1} aria-label={trans(message('Remove item'))} disabled={draft.items.length <= 1 && !item} onClick={() => removeRow(index)}>
                <DeleteIcon size="sm" />
              </IconButton>
            </Tooltip>
          </div>
        ))}
      </div>
      <Button variant="text" size="sm" className="self-start" startIcon={<PlusIcon size="sm" />} onClick={addRow}>
        <Trans message="Add item" />
      </Button>
      {error === 'empty' && (
        <p className="text-sm text-danger">
          <Trans message="Add at least one item." />
        </p>
      )}
    </div>
  );

  const rangePane = (
    <div className="flex items-end gap-8">
      <TextField
        className="min-w-0 flex-auto"
        label={<Trans message="Range" />}
        placeholder="Sheet1!$A$1:$A$10"
        value={draft.range}
        autoComplete="off"
        invalid={error === 'range'}
        errorMessage={error === 'range' ? <Trans message="Choose a range on the grid or type one, for example A1:A10." /> : undefined}
        onChange={event => set({range: event.target.value})}
        onKeyDown={event => {
          if (event.key !== 'Enter') return;
          event.preventDefault();
          void save();
        }}
      />
      <Tooltip label={<Trans message="Select on the grid" />}>
        <IconButton size="md" aria-label={trans(message('Select on the grid'))} onClick={() => close({action: 'pick', draft} satisfies DropdownResult)}>
          <SelectionIcon size="sm" />
        </IconButton>
      </Tooltip>
    </div>
  );

  return (
    <Dialog size="w-[440px]">
      <DialogHeader>{existing ? <Trans message="Edit dropdown" /> : <Trans message="Dropdown" />}</DialogHeader>
      <DialogBody className="flex flex-col gap-14">
        <SegmentedControl
          fullWidth
          aria-label={trans(message('Values from'))}
          value={draft.source}
          onChange={source => {
            set({source});
            if (source === 'items') setCaret({row: Math.max(0, draft.items.findIndex(item => !item)), at: 'end'});
          }}
          options={[
            {value: 'items', label: <Trans message="Items" />},
            {value: 'range', label: <Trans message="A range" />},
          ]}
        />
        <TabPanes
          active={draft.source}
          panes={[
            {key: 'items', content: itemsPane},
            {key: 'range', content: rangePane},
          ]}
        />
        <Checkbox checked={draft.reject} onChange={event => set({reject: event.target.checked})}>
          <Trans message="Reject values that are not in the list" />
        </Checkbox>
      </DialogBody>
      <DialogFooter
        startAction={
          existing ? (
            <Button variant="text" onClick={() => close({action: 'remove'} satisfies DropdownResult)}>
              <Trans message="Remove dropdown" />
            </Button>
          ) : undefined
        }
      >
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" onClick={() => void save()}>
          <Trans message="Save" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

export async function openDropdown({engine}: Pick<CommandContext, 'engine'>) {
  let opened = await engine.client.host<ValidationOpen>('cellValidationOpen');
  if (opened.status === 'mixed') opened = await engine.client.host<ValidationOpen>('cellValidationOpen', null);
  else if (opened.status === 'extend') opened = await engine.client.host<ValidationOpen>('cellValidationOpen', true);
  if (!opened.props) return;
  const props = opened.props;
  const existing = props.type === V_TYPE.list;
  let draft = draftOf(props, opened.separator || ',');
  for (;;) {
    const result = await openEngineDialog<{props: ValidationValues; draft: DropdownDraft; existing: boolean}, DropdownResult>(engine, DropdownDialog, {props, draft, existing});
    if (!result) {
      await engine.client.host('cellValidationCancel');
      return;
    }
    if (result.action === 'save') return;
    if (result.action === 'remove') {
      await engine.client.host('cellValidationApply', {...props, type: V_TYPE.none, formula1: '', formula2: ''}, false);
      return;
    }
    const range = await pickRange({type: SELECTION_DIALOG.none, value: result.draft.range, title: message('Select the values for the dropdown')});
    draft = {...result.draft, range: range ?? result.draft.range};
  }
}
