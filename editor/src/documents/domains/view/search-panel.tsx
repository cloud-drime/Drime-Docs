import React, {useCallback, useEffect, useRef, useState} from 'react';
import clsx from 'clsx';
import {message, Trans, useTrans} from '../../../i18n';
import {Button, Checkbox, SearchField, TextField, toast} from '../../../ui';
import {ChromeIconButton} from '../../../shell/chrome-icon-button';
import {ChevronDownIcon, ChevronUpIcon} from '@drime-docs/icons';
import {useEngine, useEngineEvent, useEngineValue} from '../../../engine/engine-context';
import {useCommandRunner, useEditorMode} from '../../../commands/command-context';
import {PanelFrame} from '../../../shell/panels/panel-frame';
import {FormatBar, hasTextFormat, type TextFormat} from '../auto-format/format-bar';
import {usePanelPresence} from './view-state';

const INPUT_DELAY_MS = 400;
const MAX_LISTED_RESULTS = 300;

interface SearchResult {
  id: string;
  before: string;
  match: string;
  after: string;
}

interface PatternResult {
  count: number;
  current: number;
  results: SearchResult[];
  tooMany: boolean;
  error?: string;
}

interface ChangeResult {
  error?: string;
  found?: number;
  replaced?: number;
  formatted?: number;
  skipped?: number;
}

type Status =
  | {kind: 'empty'}
  | {kind: 'none'}
  | {kind: 'invalid'}
  | {kind: 'position'; current: number; total: number}
  | {kind: 'changed'}
  | {kind: 'replaced'; count: number}
  | {kind: 'partial'; replaced: number; found: number; skipped: number}
  | {kind: 'incomplete'; changed: number; found: number};

export interface SearchFocusRequest {
  field: 'find' | 'replace';
  at: number;
}

interface SearchOptions {
  text: string;
  matchCase: boolean;
  wholeWord: boolean;
  regex: boolean;
}

export function SearchPanel() {
  const engine = useEngine();
  const {trans} = useTrans();
  const runCommand = useCommandRunner();
  const canReplace = useEditorMode() !== 'view';
  const close = () => runCommand('view.find-close');
  usePanelPresence('search');
  const [text, setText] = useState('');
  const [replaceWith, setReplaceWith] = useState('');
  const [matchCase, setMatchCase] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);
  const [regex, setRegex] = useState(false);
  const [format, setFormat] = useState<TextFormat>({});
  const [wholeWordLocked, setWholeWordLocked] = useState(false);
  const [status, setStatus] = useState<Status>({kind: 'empty'});
  const [results, setResults] = useState<SearchResult[]>([]);
  const [tooMany, setTooMany] = useState(false);
  const [current, setCurrent] = useState(0);
  const [total, setTotal] = useState(0);
  const [replaceEnabled, setReplaceEnabled] = useState(false);

  const findInput = useRef<HTMLInputElement | null>(null);
  const replaceInput = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const timer = useRef<number>();
  const contentChanged = useRef(false);
  const waitingForResults = useRef(false);
  const searched = useRef('');
  const options = useRef<SearchOptions>({text, matchCase, wholeWord, regex});
  options.current = {text, matchCase, wholeWord, regex};

  const clearResults = useCallback(() => {
    setResults([]);
    setTooMany(false);
  }, []);

  const forgetResults = useCallback(() => {
    clearResults();
    setCurrent(0);
    setTotal(0);
    setReplaceEnabled(false);
  }, [clearResults]);

  const showPattern = useCallback(
    (result: PatternResult) => {
      if (result.error) {
        forgetResults();
        setStatus({kind: 'invalid'});
        return;
      }
      if (!result.count) {
        forgetResults();
        setStatus({kind: 'none'});
        return;
      }
      setResults(result.results);
      setTooMany(result.tooMany);
      setCurrent(result.current);
      setTotal(result.count);
      setReplaceEnabled(true);
      setStatus({kind: 'position', current: result.current, total: result.count});
    },
    [forgetResults],
  );

  const findPattern = useCallback(
    async (move: {step?: 'forward' | 'back'; index?: number}) => {
      const query = options.current;
      searched.current = query.text;
      const result = await engine.client.host<PatternResult>('findPattern', {...query, ...move});
      showPattern(result);
    },
    [engine, showPattern],
  );

  const search = useCallback(
    async (direction: 'forward' | 'back' | 'first', keepList = false) => {
      window.clearTimeout(timer.current);
      timer.current = undefined;
      const {text: query, matchCase: caseSensitive, wholeWord: whole, regex: pattern} = options.current;
      if (pattern) {
        contentChanged.current = false;
        setWholeWordLocked(false);
        await findPattern(direction === 'first' ? {} : {step: direction});
        return;
      }
      const update = !keepList || contentChanged.current;
      contentChanged.current = false;
      if (update) clearResults();
      searched.current = query;
      const {count, punctuation} = await engine.client.host<{count: number; punctuation: boolean}>('searchFind', {
        text: query,
        matchCase: caseSensitive,
        wholeWord: whole,
        forward: direction !== 'back',
      });
      setWholeWordLocked(punctuation);
      if (punctuation) setWholeWord(false);
      if (!count) {
        forgetResults();
        setStatus({kind: 'none'});
        return;
      }
      if (update && count <= MAX_LISTED_RESULTS) void engine.client.call('asc_StartTextAroundSearch');
      setTooMany(count > MAX_LISTED_RESULTS);
      setReplaceEnabled(true);
    },
    [engine, clearResults, forgetResults, findPattern],
  );

  const resetEngineSearch = useCallback(() => {
    void engine.client.call('asc_endFindText');
    void engine.client.host('findPatternReset');
  }, [engine]);

  const onTextChange = (value: string) => {
    setText(value);
    options.current.text = value;
    window.clearTimeout(timer.current);
    if (value === searched.current) return;
    timer.current = window.setTimeout(() => {
      timer.current = undefined;
      if (value) {
        void search('first');
      } else {
        searched.current = '';
        resetEngineSearch();
        forgetResults();
        setStatus({kind: 'empty'});
      }
    }, INPUT_DELAY_MS);
  };

  const onOption = (patch: Partial<Omit<SearchOptions, 'text'>>) => {
    if (patch.matchCase !== undefined) setMatchCase(patch.matchCase);
    if (patch.wholeWord !== undefined) setWholeWord(patch.wholeWord);
    if (patch.regex !== undefined) {
      setRegex(patch.regex);
      resetEngineSearch();
    }
    Object.assign(options.current, patch);
    if (options.current.text) void search('first');
  };

  const step = (direction: 'forward' | 'back') => {
    if (options.current.text) void search(direction, !timer.current);
  };

  const report = (result: ChangeResult, all: boolean) => {
    if (result.error) {
      setStatus({kind: 'invalid'});
      return false;
    }
    const changed = result.replaced ?? result.formatted ?? 0;
    if (!all) return true;
    if (!result.found) toast(message('No results were found. Adjust the search options and try again.'));
    else if (result.skipped) setStatus({kind: 'incomplete', changed, found: result.found});
    else setStatus({kind: 'replaced', count: changed});
    return true;
  };

  const replaceStyled = async (all: boolean) => {
    const query = options.current;
    const result = await engine.client
      .host<ChangeResult>('replaceMatches', {...query, replaceWith, format, all})
      .catch((): ChangeResult => ({found: 0, replaced: 0, skipped: 1}));
    if (!report(result, all)) return;
    if (all) {
      resetEngineSearch();
      forgetResults();
      return;
    }
    if (query.regex) await findPattern({index: current});
    else await search('forward');
  };

  const replace = async (all: boolean) => {
    if (!options.current.text) return;
    if (options.current.regex || hasTextFormat(format)) {
      await replaceStyled(all);
      return;
    }
    const result = await engine.client.host<{error?: string; more?: boolean}>('searchReplace', {
      text: options.current.text,
      replaceWith,
      matchCase: options.current.matchCase,
      wholeWord: options.current.wholeWord,
      all,
    });
    if (result.error) {
      toast.danger(message(':character is not a valid special character for the "Replace with" box.', {values: {character: result.error}}));
      replaceInput.current?.focus();
      replaceInput.current?.select();
      return;
    }
    if (all) {
      forgetResults();
    } else if (!result.more) {
      forgetResults();
      setStatus({kind: 'none'});
    }
  };

  const formatAll = async () => {
    const query = options.current;
    if (!query.text || !hasTextFormat(format)) return;
    const result = await engine.client.host<ChangeResult>('formatMatches', {...query, format}).catch((): ChangeResult => ({found: 0, formatted: 0}));
    if (result.error) {
      setStatus({kind: 'invalid'});
      return;
    }
    if (!result.found) {
      toast(message('No results were found. Adjust the search options and try again.'));
      return;
    }
    toast(message(':count matches formatted.', {values: {count: result.formatted ?? 0}}));
    await search('first');
  };

  useEngineEvent('asc_onSetSearchCurrent', (position: number, count: number) => {
    if (position === -1 || options.current.regex) return;
    setCurrent(position);
    setTotal(count);
    setStatus({kind: 'position', current: position, total: count});
    setTooMany(count > MAX_LISTED_RESULTS);
  });
  useEngineEvent('asc_onStartTextAroundSearch', () => {
    waitingForResults.current = true;
  });
  useEngineEvent('asc_onGetTextAroundSearchPack', (pack: [string, [string, string, string]][]) => {
    if (!waitingForResults.current || options.current.regex) return;
    waitingForResults.current = false;
    if (!pack.length || pack.length > MAX_LISTED_RESULTS) return;
    setResults(pack.map(([id, [before, match, after]]) => ({id, before, match, after})));
  });
  useEngineEvent('asc_onRemoveTextAroundSearch', (ids: string[]) => {
    if (options.current.regex) return;
    setResults(items => items.filter(item => !ids.includes(item.id)));
  });
  useEngineEvent('asc_onSearchEnd', () => {
    if (options.current.regex) return;
    if (!contentChanged.current) {
      contentChanged.current = true;
      setStatus({kind: 'changed'});
      setReplaceEnabled(false);
    }
  });
  useEngineEvent('asc_onReplaceAll', (found: number, replaced: number) => {
    if (!found) {
      toast(message('No results were found. Adjust the search options and try again.'));
    } else if (found - replaced > 0) {
      setStatus({kind: 'partial', replaced, found, skipped: found - replaced});
    } else {
      setStatus({kind: 'replaced', count: replaced});
    }
  });

  useEffect(() => {
    void engine.client.call('asc_selectSearchingResults', true);
    return () => {
      window.clearTimeout(timer.current);
      void engine.client.call('asc_selectSearchingResults', false);
      void engine.client.host('findPatternReset');
    };
  }, [engine]);

  const applyFocusRequest = useCallback(
    async (request: SearchFocusRequest | undefined) => {
      const selected = ((await engine.client.call<string>('asc_GetSelectedText')) ?? '').trim();
      if (selected) {
        setText(selected);
        options.current.text = selected;
        void search('first');
      }
      const target = request?.field === 'replace' && selected && canReplace ? replaceInput.current : findInput.current;
      window.setTimeout(() => {
        target?.focus();
        target?.select();
      }, 10);
    },
    [engine, search, canReplace],
  );

  const request = useEngineValue('docs:search-focus', args => (args[0] as SearchFocusRequest).at, 0);
  useEffect(() => {
    void applyFocusRequest(engine.store.get('docs:search-focus')?.[0] as SearchFocusRequest | undefined);
  }, [request, applyFocusRequest, engine]);

  useEffect(() => {
    listRef.current?.querySelector('[data-selected="true"]')?.scrollIntoView({block: 'nearest'});
  }, [current, results]);

  const selectResult = (result: SearchResult) => {
    if (options.current.regex) void findPattern({index: Number(result.id)});
    else if (contentChanged.current) void search('forward');
    else void engine.client.call('asc_SelectSearchElement', result.id);
  };

  const canNavigate = text !== '' && total > 0;
  const styled = hasTextFormat(format);
  const onEscape = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
  };

  return (
    <PanelFrame title={canReplace ? <Trans message="Find and replace" /> : <Trans message="Find" />} onClose={close}>
      <div className="flex flex-shrink-0 flex-col gap-10 p-16" onKeyDown={onEscape}>
        <SearchField
          value={text}
          onChange={onTextChange}
          inputRef={findInput}
          placeholder={trans(message('Find'))}
          inputTestId="docs-find"
          onKeyDown={event => {
            if (event.key === 'Enter') {
              event.preventDefault();
              step(event.shiftKey ? 'back' : 'forward');
            }
          }}
        />
        {canReplace && (
          <>
            <TextField
              value={replaceWith}
              inputRef={replaceInput}
              placeholder={trans(message('Replace with'))}
              aria-label={trans(message('Replace with'))}
              onChange={event => setReplaceWith(event.target.value)}
              onKeyDown={(event: React.KeyboardEvent) => {
                if (event.key === 'Enter' && replaceEnabled) {
                  event.preventDefault();
                  void replace(false);
                }
              }}
            />
            <div className="flex flex-col gap-6">
              <span className="text-xs text-muted">
                <Trans message="Replace with formatting" />
              </span>
              <FormatBar value={format} onChange={setFormat} />
            </div>
          </>
        )}
        <div className="flex min-h-[26px] items-center gap-4">
          <div className="min-w-0 flex-auto text-xs text-muted" aria-live="polite">
            <StatusLine status={status} onAgain={() => void search('forward')} />
          </div>
          <ChromeIconButton size="xs" label={<Trans message="Previous result" />} ariaLabel={trans(message('Previous result'))} disabled={!canNavigate} onClick={() => step('back')}>
            <ChevronUpIcon size="sm" />
          </ChromeIconButton>
          <ChromeIconButton size="xs" label={<Trans message="Next result" />} ariaLabel={trans(message('Next result'))} disabled={!canNavigate} onClick={() => step('forward')}>
            <ChevronDownIcon size="sm" />
          </ChromeIconButton>
        </div>
        {canReplace && (
          <div className="flex flex-col gap-8">
            <div className="flex items-center gap-8">
              <Button variant="outline" className="min-w-0 flex-1" disabled={!replaceEnabled} onClick={() => void replace(false)}>
                <Trans message="Replace" />
              </Button>
              <Button variant="outline" className="min-w-0 flex-1" disabled={!replaceEnabled} onClick={() => void replace(true)}>
                <Trans message="Replace all" />
              </Button>
            </div>
            {styled && (
              <Button variant="outline" className="w-full" disabled={!replaceEnabled} onClick={() => void formatAll()}>
                <Trans message="Format all" />
              </Button>
            )}
          </div>
        )}
        <div className="flex flex-col gap-8">
          <Checkbox checked={matchCase} onChange={event => onOption({matchCase: event.target.checked})}>
            <Trans message="Case sensitive" />
          </Checkbox>
          <Checkbox checked={wholeWord} disabled={wholeWordLocked && !regex} onChange={event => onOption({wholeWord: event.target.checked})}>
            <Trans message="Whole words only" />
          </Checkbox>
          <Checkbox checked={regex} onChange={event => onOption({regex: event.target.checked})}>
            <Trans message="Match using regular expressions" />
          </Checkbox>
        </div>
      </div>
      <div ref={listRef} className="docs-scrollbar min-h-0 flex-auto overflow-y-auto border-t border-divider px-10 py-8" role="list" aria-label={trans(message('Search results'))}>
        {tooMany ? (
          <div className="px-6 py-8 text-sm text-muted">
            <Trans message="There are too many results to show here" />
          </div>
        ) : (
          results.map((result, index) => (
            <button
              key={result.id}
              type="button"
              role="listitem"
              data-selected={index === current}
              className={clsx('line-clamp-2 w-full rounded-lg px-8 py-6 text-left text-sm', index === current ? 'bg-selected' : 'hover:bg-hover')}
              onClick={() => selectResult(result)}
            >
              {result.before}
              <b className="font-semibold">{result.match}</b>
              {result.after}
            </button>
          ))
        )}
      </div>
    </PanelFrame>
  );
}

function StatusLine({status, onAgain}: {status: Status; onAgain: () => void}) {
  switch (status.kind) {
    case 'empty':
      return <Trans message="No search results" />;
    case 'none':
      return <Trans message="No matches" />;
    case 'invalid':
      return <Trans message="This regular expression is not valid" />;
    case 'position':
      return <Trans message="Search results: :current/:total" values={{current: status.current + 1, total: status.total}} />;
    case 'changed':
      return (
        <>
          <Trans message="Document changed." />{' '}
          <button type="button" className="underline" onClick={onAgain}>
            <Trans message="Search again for accurate results." />
          </button>
        </>
      );
    case 'replaced':
      return <Trans message=":count items replaced." values={{count: status.count}} />;
    case 'partial':
      return <Trans message=":replaced/:found items replaced. The remaining :skipped items are locked by other people." values={status} />;
    case 'incomplete':
      return <Trans message=":changed/:found items replaced. The others could not be changed." values={status} />;
  }
}
