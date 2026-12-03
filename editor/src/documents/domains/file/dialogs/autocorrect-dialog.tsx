import {type ReactNode, useCallback, useEffect, useMemo, useState} from 'react';
import {message, Trans, useTrans} from '../../../../i18n';
import {Button, Checkbox, Dialog, DialogBody, DialogFooter, DialogHeader, IconButton, Option, PillTabs, type PrimitiveValue, SearchField, Select, TextField, useDialogContext} from '../../../../ui';
import {CloseIcon} from '@drime-docs/icons';
import {useEngine} from '../../../../engine/engine-context';
import {TabPanes} from '../../../../shell/engine-dialog';
import {AutoCorrectPreferences, DEFAULT_AUTO_CORRECT, loadPreferences, savePreferences} from '../preferences';

type Tab = 'math' | 'functions' | 'autoformat' | 'text';

interface AutoCorrectState {
  symbols: {replaced: string; by: string}[];
  functions: string[];
  exceptions: Record<string, string[]>;
  languages: string[];
}

function persist(change: (values: AutoCorrectPreferences) => AutoCorrectPreferences) {
  const preferences = loadPreferences();
  savePreferences({...preferences, autoCorrect: change(preferences.autoCorrect ?? DEFAULT_AUTO_CORRECT)});
}

const toggleFlag = (key: keyof AutoCorrectPreferences, value: boolean) => persist(values => ({...values, [key]: value}));

const LANGUAGE_NAMES: Record<string, string> = {
  '1030': 'Dansk',
  '1031': 'Deutsch',
  '1033': 'English',
  '1036': 'Français',
  '1040': 'Italiano',
  '1045': 'Polski',
  '1049': 'Русский',
  '1053': 'Svenska',
  '2070': 'Português',
  '3082': 'Español',
};

export function AutoCorrectDialog() {
  const {close} = useDialogContext();
  const engine = useEngine();
  const [tab, setTab] = useState<Tab>('math');
  const [state, setState] = useState<AutoCorrectState | null>(null);
  const [values, setValues] = useState(() => loadPreferences().autoCorrect);

  const refresh = useCallback(() => {
    void engine.client.host<AutoCorrectState>('fileAutoCorrectState').then(setState);
  }, [engine]);
  useEffect(refresh, [refresh]);

  const action = useCallback(
    async (name: string, a?: unknown, b?: unknown) => {
      await engine.client.host('fileAutoCorrectAction', name, a, b);
      refresh();
    },
    [engine, refresh],
  );

  const change = (update: (current: AutoCorrectPreferences) => AutoCorrectPreferences) => {
    persist(update);
    setValues(loadPreferences().autoCorrect);
  };

  const view = useMemo(() => {
    if (!state) return null;
    const added = new Map(values.mathAdded);
    const known = new Set(state.symbols.map(row => row.replaced));
    const symbols = state.symbols.filter(row => !values.mathRemoved.includes(row.replaced)).map(row => (added.has(row.replaced) ? {...row, by: added.get(row.replaced)!} : row));
    values.mathAdded.forEach(([replaced, by]) => {
      if (!known.has(replaced)) symbols.push({replaced, by});
    });
    const functions = [...state.functions.filter(item => !values.functionsRemoved.includes(item)), ...values.functionsAdded.filter(item => !state.functions.includes(item))];
    return {...state, symbols, functions};
  }, [state, values]);

  const flag = (key: keyof AutoCorrectPreferences, method: string, label: ReactNode) => (
    <Checkbox
      checked={values[key] as boolean}
      onChange={event => {
        const checked = event.target.checked;
        setValues(current => ({...current, [key]: checked}));
        toggleFlag(key, checked);
        void engine.client.call(method, checked);
      }}
    >
      {label}
    </Checkbox>
  );

  return (
    <Dialog size="w-[600px]">
      <DialogHeader>
        <Trans message="Autocorrect" />
      </DialogHeader>
      <DialogBody>
        <PillTabs
          size="sm"
          value={tab}
          onChange={next => setTab(next as Tab)}
          items={[
            {key: 'math', label: <Trans message="Math symbols" />},
            {key: 'functions', label: <Trans message="Recognized functions" />},
            {key: 'autoformat', label: <Trans message="Format as you type" />},
            {key: 'text', label: <Trans message="Text" />},
          ]}
        />
        <TabPanes
          className="mt-14 text-sm"
          active={tab}
          panes={[
            {
              key: 'math',
              content: (
                <MathSymbols
                  state={view}
                  replaceOnType={values.mathReplaceOnType}
                  onReplaceOnType={value => {
                    setValues(current => ({...current, mathReplaceOnType: value}));
                    toggleFlag('mathReplaceOnType', value);
                    void action('symbols-replace-on-type', value);
                  }}
                  onAdd={(replaced, by) => {
                    change(prefs => ({...prefs, mathAdded: [...prefs.mathAdded.filter(item => item[0] !== replaced), [replaced, by]], mathRemoved: prefs.mathRemoved.filter(item => item !== replaced)}));
                    void action('symbol-add', replaced, by);
                  }}
                  onRemove={replaced => {
                    const isDefault = !!state?.symbols.some(row => row.replaced === replaced);
                    change(prefs => ({...prefs, mathRemoved: isDefault ? [...prefs.mathRemoved.filter(item => item !== replaced), replaced] : prefs.mathRemoved, mathAdded: prefs.mathAdded.filter(item => item[0] !== replaced)}));
                    void action('symbol-remove', replaced);
                  }}
                  onReset={() => {
                    change(prefs => ({...prefs, mathAdded: [], mathRemoved: []}));
                    void action('symbols-reset');
                  }}
                />
              ),
            },
            {
              key: 'functions',
              content: (
                <Functions
                  state={view}
                  onAdd={name => {
                    change(prefs => ({...prefs, functionsAdded: [...prefs.functionsAdded.filter(item => item !== name), name], functionsRemoved: prefs.functionsRemoved.filter(item => item !== name)}));
                    void action('function-add', name);
                  }}
                  onRemove={name => {
                    const isDefault = !!state?.functions.includes(name);
                    change(prefs => ({...prefs, functionsRemoved: isDefault ? [...prefs.functionsRemoved.filter(item => item !== name), name] : prefs.functionsRemoved, functionsAdded: prefs.functionsAdded.filter(item => item !== name)}));
                    void action('function-remove', name);
                  }}
                  onReset={() => {
                    change(prefs => ({...prefs, functionsAdded: [], functionsRemoved: []}));
                    void action('functions-reset');
                  }}
                />
              ),
            },
            {
              key: 'autoformat',
              content: (
                <div className="flex flex-col gap-10">
                  {flag('smartQuotes', 'asc_SetAutoCorrectSmartQuotes', <Trans message="Replace straight quotes with curly quotes" />)}
                  {flag('hyphens', 'asc_SetAutoCorrectHyphensWithDash', <Trans message="Replace double hyphens with a dash" />)}
                  {flag('hyperlinks', 'asc_SetAutoCorrectHyperlinks', <Trans message="Turn web addresses into links" />)}
                  {flag('doubleSpacePeriod', 'asc_SetAutoCorrectDoubleSpaceWithPeriod', <Trans message="Add a period after a double space" />)}
                  {flag('bulleted', 'asc_SetAutomaticBulletedLists', <Trans message="Start bulleted lists automatically" />)}
                  {flag('numbered', 'asc_SetAutomaticNumberedLists', <Trans message="Start numbered lists automatically" />)}
                </div>
              ),
            },
            {
              key: 'text',
              content: (
                <div className="flex flex-col gap-10">
                  {flag('firstLetterSentences', 'asc_SetAutoCorrectFirstLetterOfSentences', <Trans message="Capitalize the first letter of sentences" />)}
                  {flag('firstLetterCells', 'asc_SetAutoCorrectFirstLetterOfCells', <Trans message="Capitalize the first letter of table cells" />)}
                  <Exceptions
                    state={state}
                    onAdd={(word, language) => {
                      persist(prefs => ({
                        ...prefs,
                        exceptionsAdded: {...prefs.exceptionsAdded, [language]: [...(prefs.exceptionsAdded[language] ?? []).filter(item => item !== word), word]},
                        exceptionsRemoved: {...prefs.exceptionsRemoved, [language]: (prefs.exceptionsRemoved[language] ?? []).filter(item => item !== word)},
                      }));
                      void action('exception-add', word, language);
                    }}
                    onRemove={(word, language) => {
                      persist(prefs => ({
                        ...prefs,
                        exceptionsRemoved: {...prefs.exceptionsRemoved, [language]: [...(prefs.exceptionsRemoved[language] ?? []).filter(item => item !== word), word]},
                        exceptionsAdded: {...prefs.exceptionsAdded, [language]: (prefs.exceptionsAdded[language] ?? []).filter(item => item !== word)},
                      }));
                      void action('exception-remove', word, language);
                    }}
                  />
                </div>
              ),
            },
          ]}
        />
      </DialogBody>
      <DialogFooter>
        <Button variant="flat" color="primary" onClick={() => close()}>
          <Trans message="Done" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

function MathSymbols({
  state,
  replaceOnType,
  onReplaceOnType,
  onAdd,
  onRemove,
  onReset,
}: {
  state: AutoCorrectState | null;
  replaceOnType: boolean;
  onReplaceOnType: (value: boolean) => void;
  onAdd: (replaced: string, by: string) => void;
  onRemove: (replaced: string) => void;
  onReset: () => void;
}) {
  const {trans} = useTrans();
  const [query, setQuery] = useState('');
  const [replaced, setReplaced] = useState('');
  const [by, setBy] = useState('');
  const rows = useMemo(() => (state?.symbols ?? []).filter(row => row.replaced.toLowerCase().includes(query.toLowerCase())), [state, query]);
  return (
    <div className="flex flex-col gap-10">
      <Checkbox checked={replaceOnType} onChange={event => onReplaceOnType(event.target.checked)}>
        <Trans message="Replace as you type" />
      </Checkbox>
      <div className="flex items-end gap-8">
        <TextField className="flex-1" label={<Trans message="Replace" />} value={replaced} onChange={event => setReplaced(event.target.value)} />
        <TextField className="flex-1" label={<Trans message="With" />} value={by} onChange={event => setBy(event.target.value)} />
        <Button
          variant="outline"
          className="!h-42"
          disabled={!replaced || !by}
          onClick={() => {
            onAdd(replaced, by);
            setReplaced('');
            setBy('');
          }}
        >
          <Trans message="Add" />
        </Button>
      </div>
      <SearchField value={query} onChange={setQuery} placeholder={trans(message('Search'))} />
      <ul className="docs-scrollbar h-200 overflow-y-auto">
        {rows.map(row => (
          <li key={row.replaced} className="flex items-center gap-10 rounded-lg px-6 py-2 hover:bg-hover">
            <span className="min-w-0 flex-auto truncate">{row.replaced}</span>
            <span className="w-[80px] truncate">{row.by}</span>
            <IconButton size="xs" aria-label={trans(message('Delete'))} onClick={() => onRemove(row.replaced)}>
              <CloseIcon size="sm" />
            </IconButton>
          </li>
        ))}
      </ul>
      <div>
        <Button variant="text" size="xs" onClick={onReset}>
          <Trans message="Reset to defaults" />
        </Button>
      </div>
    </div>
  );
}

function Functions({state, onAdd, onRemove, onReset}: {state: AutoCorrectState | null; onAdd: (name: string) => void; onRemove: (name: string) => void; onReset: () => void}) {
  const {trans} = useTrans();
  const [query, setQuery] = useState('');
  const [name, setName] = useState('');
  const rows = useMemo(() => (state?.functions ?? []).filter(item => item.toLowerCase().includes(query.toLowerCase())), [state, query]);
  return (
    <div className="flex flex-col gap-10">
      <div className="flex items-end gap-8">
        <TextField className="flex-1" label={<Trans message="New function" />} value={name} onChange={event => setName(event.target.value)} />
        <Button
          variant="outline"
          className="!h-42"
          disabled={!name}
          onClick={() => {
            onAdd(name);
            setName('');
          }}
        >
          <Trans message="Add" />
        </Button>
      </div>
      <SearchField value={query} onChange={setQuery} placeholder={trans(message('Search'))} />
      <ul className="docs-scrollbar h-200 overflow-y-auto">
        {rows.map(item => (
          <li key={item} className="flex items-center gap-10 rounded-lg px-6 py-2 hover:bg-hover">
            <span className="min-w-0 flex-auto truncate">{item}</span>
            <IconButton size="xs" aria-label={trans(message('Delete'))} onClick={() => onRemove(item)}>
              <CloseIcon size="sm" />
            </IconButton>
          </li>
        ))}
      </ul>
      <div>
        <Button variant="text" size="xs" onClick={onReset}>
          <Trans message="Reset to defaults" />
        </Button>
      </div>
    </div>
  );
}

function Exceptions({state, onAdd, onRemove}: {state: AutoCorrectState | null; onAdd: (word: string, language: string) => void; onRemove: (word: string, language: string) => void}) {
  const {trans} = useTrans();
  const languages = state?.languages ?? [];
  const [language, setLanguage] = useState<string | undefined>(undefined);
  const active = language ?? languages[0];
  const [word, setWord] = useState('');
  const words = active ? (state?.exceptions[active] ?? []) : [];
  return (
    <div className="mt-6 flex flex-col gap-10">
      <p className="font-medium text-main">
        <Trans message="Do not capitalize after" />
      </p>
      <div className="flex items-end gap-8">
        <Select className="w-[150px]" selectedValue={active} onSelectionChange={(next: PrimitiveValue) => setLanguage(String(next))}>
          {languages.map(item => (
            <Option key={item} value={item}>
              {LANGUAGE_NAMES[item] ?? item}
            </Option>
          ))}
        </Select>
        <TextField className="flex-1" value={word} onChange={event => setWord(event.target.value)} />
        <Button
          variant="outline"
          className="!h-42"
          disabled={!word || !active}
          onClick={() => {
            onAdd(word, active!);
            setWord('');
          }}
        >
          <Trans message="Add" />
        </Button>
      </div>
      <ul className="docs-scrollbar h-[150px] overflow-y-auto">
        {words.map(item => (
          <li key={item} className="flex items-center gap-10 rounded-lg px-6 py-2 hover:bg-hover">
            <span className="min-w-0 flex-auto truncate">{item}</span>
            <IconButton size="xs" aria-label={trans(message('Delete'))} onClick={() => onRemove(item, active!)}>
              <CloseIcon size="sm" />
            </IconButton>
          </li>
        ))}
      </ul>
    </div>
  );
}
