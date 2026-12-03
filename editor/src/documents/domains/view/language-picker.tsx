import {useMemo, useState} from 'react';
import clsx from 'clsx';
import {message, useTrans} from '../../../i18n';
import {SearchField} from '../../../ui';
import {CheckIcon, SpellCheckIcon} from '@drime-docs/icons';
import {useEngineValue} from '../../../engine/engine-context';
import {allLanguages, LanguageInfo, languageByCode} from './languages';

const NO_LANGUAGES: number[] = [];
const RECENT_KEY = 'docs.recent-languages';
const RECENT_COUNT = 5;

function useSpellLanguages(): number[] {
  return useEngineValue('docs:spell-languages', args => args[0] as number[], NO_LANGUAGES);
}

function readRecent(): number[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
  } catch {
    return [];
  }
}

export function rememberLanguage(code: number) {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify([code, ...readRecent().filter(item => item !== code)].slice(0, RECENT_COUNT)));
  } catch {}
}

function Row({language, selected, spelling, onSelect}: {language: LanguageInfo; selected: boolean; spelling: boolean; onSelect: () => void}) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      className="flex h-40 w-full items-center gap-10 rounded-[10px] px-10 text-left text-sm text-main hover:bg-hover"
      onClick={onSelect}
    >
      <span className="flex h-20 w-20 flex-shrink-0 items-center justify-center text-muted">{spelling && <SpellCheckIcon size="sm" />}</span>
      <span className="min-w-0 flex-auto truncate">{language.native}</span>
      <span className="min-w-0 truncate text-xs text-muted">{language.english}</span>
      {selected && <CheckIcon size="sm" className="flex-shrink-0" />}
    </button>
  );
}

export function LanguageList({value, onSelect, className}: {value: number | null; onSelect: (code: number) => void; className?: string}) {
  const {trans} = useTrans();
  const spelling = useSpellLanguages();
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const languages = useMemo(
    () => allLanguages().filter(language => !needle || language.native.toLowerCase().includes(needle) || language.english.toLowerCase().includes(needle)),
    [needle],
  );
  const recent = useMemo(() => (needle ? [] : readRecent().map(languageByCode).filter((language): language is LanguageInfo => !!language)), [needle]);
  const row = (language: LanguageInfo, key: string) => (
    <Row key={key} language={language} selected={language.code === value} spelling={spelling.includes(language.code)} onSelect={() => onSelect(language.code)} />
  );
  return (
    <div className={clsx('flex min-h-0 flex-col gap-6', className)}>
      <SearchField size="sm" value={query} onChange={setQuery} placeholder={trans(message('Search'))} />
      <div className="docs-scrollbar min-h-0 flex-auto overflow-y-auto" role="listbox" style={{maxHeight: 285}}>
        {recent.map(language => row(language, `recent${language.code}`))}
        {recent.length > 0 && <div role="separator" className="my-5 border-t border-divider" />}
        {languages.map(language => row(language, `all${language.code}`))}
      </div>
    </div>
  );
}
