import {message, Trans} from '../../../../i18n';
import {useEngineValue} from '../../../../engine/engine-context';
import {FileDetailsDialog, SectionTitle, Stat} from '../../../../shell/file/details-dialog';

const TITLE = message('Spreadsheet details');

function SheetStatistics() {
  const count = useEngineValue('cell:sheets', args => ((args[0] as {sheets?: unknown[]} | undefined)?.sheets ?? []).length, 0);
  return (
    <>
      <SectionTitle>
        <Trans message="Statistics" />
      </SectionTitle>
      <div className="grid grid-cols-2 gap-x-20 gap-y-4 text-sm sm:grid-cols-3">
        <Stat label={<Trans message="Sheets" />} value={count} counting={false} />
      </div>
    </>
  );
}

export function SheetDetailsDialog() {
  return <FileDetailsDialog title={TITLE} statistics={<SheetStatistics />} />;
}
