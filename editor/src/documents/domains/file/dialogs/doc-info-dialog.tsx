import {useEffect} from 'react';
import {message, Trans} from '../../../../i18n';
import {useEngine, useEngineValue} from '../../../../engine/engine-context';
import {FileDetailsDialog, SectionTitle, Stat} from '../../../../shell/file/details-dialog';

interface Statistics {
  pages: number;
  words: number;
  paragraphs: number;
  symbols: number;
  symbolsWithSpaces: number;
}

const NO_STATS: Statistics | null = null;
const TITLE = message('Document info');

function DocumentStatistics() {
  const engine = useEngine();
  const stats = useEngineValue<Statistics | null>(
    'asc_onDocInfo',
    args => {
      const value = args[0] as Record<string, number> | undefined;
      if (!value) return null;
      return {
        pages: value.PageCount,
        words: value.WordsCount,
        paragraphs: value.ParagraphCount,
        symbols: value.SymbolsCount,
        symbolsWithSpaces: value.SymbolsWSCount,
      };
    },
    NO_STATS,
  );
  const counting = useEngineValue('docs:stats-counting', args => !!args[0], false);

  useEffect(() => {
    engine.store.set('docs:stats-counting', true);
    void engine.client.call('startGetDocInfo');
    const off = engine.store.subscribe('asc_onGetDocInfoEnd', () => engine.store.set('docs:stats-counting', false));
    const offStop = engine.store.subscribe('asc_onGetDocInfoStop', () => engine.store.set('docs:stats-counting', false));
    return () => {
      off();
      offStop();
      void engine.client.call('stopGetDocInfo');
    };
  }, [engine]);

  return (
    <>
      <SectionTitle>
        <Trans message="Statistics" />
      </SectionTitle>
      <div className="grid grid-cols-2 gap-x-20 gap-y-4 text-sm sm:grid-cols-3">
        <Stat label={<Trans message="Pages" />} value={stats?.pages} counting={counting} />
        <Stat label={<Trans message="Words" />} value={stats?.words} counting={counting} />
        <Stat label={<Trans message="Paragraphs" />} value={stats?.paragraphs} counting={counting} />
        <Stat label={<Trans message="Characters without spaces" />} value={stats?.symbols} counting={counting} />
        <Stat label={<Trans message="Characters with spaces" />} value={stats?.symbolsWithSpaces} counting={counting} />
      </div>
    </>
  );
}

export function DocInfoDialog() {
  return <FileDetailsDialog title={TITLE} statistics={<DocumentStatistics />} />;
}
