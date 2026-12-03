import {useEffect, useState} from 'react';
import {message, Trans, useTrans} from '../../../i18n';
import {Button, Checkbox, Dialog, DialogBody, DialogFooter, DialogHeader, TextField, toast, useDialogContext} from '../../../ui';
import {DeleteIcon, PlusIcon} from '@drime-docs/icons';
import {useEngine} from '../../../engine/engine-context';
import {ChromeIconButton} from '../../../shell/chrome-icon-button';
import {FormatBar, hasTextFormat, type TextFormat} from './format-bar';

export interface AutoFormatRule {
  text: string;
  matchCase: boolean;
  wholeWord: boolean;
  format: TextFormat;
}

interface RuleRow extends AutoFormatRule {
  key: number;
}

let nextKey = 0;
const toRow = (rule: AutoFormatRule): RuleRow => ({...rule, key: nextKey++});
const blankRule = (): RuleRow => toRow({text: '', matchCase: false, wholeWord: true, format: {bold: true}});

const usable = (rule: AutoFormatRule) => rule.text.trim() !== '' && hasTextFormat(rule.format);

function RuleCard({rule, onChange, onRemove, autoFocus}: {rule: RuleRow; onChange: (next: RuleRow) => void; onRemove: () => void; autoFocus: boolean}) {
  const {trans} = useTrans();
  const missingFormat = rule.text.trim() !== '' && !hasTextFormat(rule.format);
  return (
    <div className="flex flex-col gap-10 rounded-2xl bg-alt p-12">
      <div className="flex items-center gap-8">
        <TextField
          className="min-w-0 flex-auto"
          value={rule.text}
          autoFocus={autoFocus}
          placeholder={trans(message('Word or phrase'))}
          aria-label={trans(message('Word or phrase'))}
          onChange={event => onChange({...rule, text: event.target.value})}
        />
        <ChromeIconButton size="sm" label={<Trans message="Remove rule" />} ariaLabel={trans(message('Remove rule'))} onClick={onRemove}>
          <DeleteIcon size="sm" />
        </ChromeIconButton>
      </div>
      <FormatBar value={rule.format} onChange={format => onChange({...rule, format})} />
      <div className="flex flex-wrap items-center gap-x-16 gap-y-8">
        <Checkbox checked={rule.matchCase} onChange={event => onChange({...rule, matchCase: event.target.checked})}>
          <Trans message="Match case" />
        </Checkbox>
        <Checkbox checked={rule.wholeWord} onChange={event => onChange({...rule, wholeWord: event.target.checked})}>
          <Trans message="Whole words only" />
        </Checkbox>
      </div>
      {missingFormat && (
        <p className="text-xs text-muted">
          <Trans message="Choose at least one format for this rule." />
        </p>
      )}
    </div>
  );
}

export function AutoFormatDialog() {
  const {close} = useDialogContext();
  const engine = useEngine();
  const [rules, setRules] = useState<RuleRow[] | null>(null);
  const [focusKey, setFocusKey] = useState(-1);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void engine.client
      .host<AutoFormatRule[]>('autoFormatRules')
      .then(saved => setRules(saved.length ? saved.map(toRow) : [blankRule()]))
      .catch(() => setRules([]));
  }, [engine]);

  const update = (key: number, value: RuleRow) => setRules(list => (list ?? []).map(item => (item.key === key ? value : item)));
  const remove = (key: number) => setRules(list => (list ?? []).filter(item => item.key !== key));
  const add = () => {
    const created = blankRule();
    setFocusKey(created.key);
    setRules(list => [...(list ?? []), created]);
  };

  const list = rules ?? [];
  const invalid = list.some(rule => rule.text.trim() !== '' && !hasTextFormat(rule.format));
  const kept = list.filter(usable).map(({text, matchCase, wholeWord, format}) => ({text: text.trim(), matchCase, wholeWord, format}));

  const save = async (apply: boolean) => {
    setBusy(true);
    try {
      await engine.client.host('autoFormatSave', kept);
      if (apply && kept.length) {
        const result = await engine.client.host<{found: number; formatted: number}>('autoFormatApply', kept);
        toast(message(':count matches formatted.', {values: {count: result.formatted}}));
      }
      close();
    } catch {
      toast.danger(message('The rules could not be saved. Try again.'));
      setBusy(false);
    }
  };

  return (
    <Dialog size="lg">
      <DialogHeader>
        <Trans message="Automatic formatting" />
      </DialogHeader>
      <DialogBody>
        <p className="mb-14 text-sm text-muted">
          <Trans message="Words and phrases you list here get their formatting everywhere in the document, and again as you type. The rules are saved with the document." />
        </p>
        <div className="docs-scrollbar flex h-[340px] flex-col gap-10 overflow-y-auto">
          {list.map(rule => (
            <RuleCard key={rule.key} rule={rule} autoFocus={rule.key === focusKey} onChange={value => update(rule.key, value)} onRemove={() => remove(rule.key)} />
          ))}
          {rules !== null && (
            <Button variant="text" className="self-start" startIcon={<PlusIcon size="sm" />} onClick={add}>
              <Trans message="Add rule" />
            </Button>
          )}
        </div>
      </DialogBody>
      <DialogFooter
        startAction={
          <Button variant="outline" disabled={busy || rules === null || invalid || !kept.length} onClick={() => void save(true)}>
            <Trans message="Apply to document" />
          </Button>
        }
      >
        <Button variant="text" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" disabled={busy || rules === null || invalid} onClick={() => void save(false)}>
          <Trans message="Save" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
