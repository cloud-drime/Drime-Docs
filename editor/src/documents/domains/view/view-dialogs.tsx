import {ReactNode, useEffect, useState} from 'react';
import {Trans} from '../../../i18n';
import {Button, Checkbox, Dialog, DialogBody, DialogFooter, DialogHeader, useDialogContext} from '../../../ui';
import {useEngine, useEngineEvent} from '../../../engine/engine-context';
import {LanguageList, rememberLanguage} from './language-picker';
import {setLiveCount, useLiveCountPrefs} from './live-count';

interface DocStats {
  pages: number;
  paragraphs: number;
  words: number;
  symbols: number;
  symbolsWithSpaces: number;
}

const NO_STATS: DocStats = {pages: 0, paragraphs: 0, words: 0, symbols: 0, symbolsWithSpaces: 0};

function useDocStatistics(): DocStats {
  const engine = useEngine();
  const [stats, setStats] = useState<DocStats>(NO_STATS);
  useEngineEvent('docs:doc-info', (next: DocStats) => setStats(next));
  useEffect(() => {
    void engine.client.call('startGetDocInfo').catch(error => console.error(error));
    return () => void engine.client.call('stopGetDocInfo').catch(() => {});
  }, [engine]);
  return stats;
}

function StatsRow({label, value}: {label: ReactNode; value: number}) {
  return (
    <div className="flex h-32 items-center justify-between gap-24 text-sm">
      <span className="text-muted">{label}</span>
      <span className="tabular-nums">{value < 0 ? '–' : value.toLocaleString()}</span>
    </div>
  );
}

function DocStatsRows({stats}: {stats: DocStats}) {
  return (
    <div>
      <StatsRow label={<Trans message="Pages" />} value={stats.pages} />
      <StatsRow label={<Trans message="Paragraphs" />} value={stats.paragraphs} />
      <StatsRow label={<Trans message="Words" />} value={stats.words} />
      <StatsRow label={<Trans message="Characters" />} value={stats.symbols} />
      <StatsRow label={<Trans message="Characters with spaces" />} value={stats.symbolsWithSpaces} />
    </div>
  );
}

export function WordCountDialog() {
  const {close} = useDialogContext();
  const stats = useDocStatistics();
  const live = useLiveCountPrefs();
  return (
    <Dialog size="xs">
      <DialogHeader>
        <Trans message="Word count" />
      </DialogHeader>
      <DialogBody>
        <DocStatsRows stats={stats} />
        <Checkbox className="mt-16" checked={live.on} onChange={event => setLiveCount({on: event.target.checked})} data-live-count-toggle>
          <Trans message="Display word count while typing" />
        </Checkbox>
      </DialogBody>
      <DialogFooter>
        <Button variant="flat" color="primary" onClick={() => close()}>
          <Trans message="Close" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

export function LanguageDialog({scope}: {scope: 'document' | 'text'}) {
  const {close} = useDialogContext();
  const engine = useEngine();
  const [value, setValue] = useState<number | null>(null);

  useEffect(() => {
    if (scope === 'document') {
      void engine.client.call<number>('asc_getDefaultLanguage').then(setValue);
    } else {
      setValue((engine.store.get('asc_onTextLanguage')?.[0] as number | undefined) ?? null);
    }
  }, [engine, scope]);

  const apply = () => {
    if (value === null) return;
    rememberLanguage(value);
    void engine.client.call(scope === 'document' ? 'asc_setDefaultLanguage' : 'put_TextPrLang', value);
    close();
  };

  return (
    <Dialog size="sm">
      <DialogHeader>{scope === 'document' ? <Trans message="Document language" /> : <Trans message="Language of the text" />}</DialogHeader>
      <DialogBody>
        <LanguageList value={value} onSelect={setValue} />
      </DialogBody>
      <DialogFooter>
        <Button variant="text" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" disabled={value === null} onClick={apply}>
          <Trans message="OK" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
