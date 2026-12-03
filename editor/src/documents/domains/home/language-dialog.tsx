import {useMemo, useState} from 'react';
import {Trans} from '../../../i18n';
import {Button, Dialog, DialogBody, DialogFooter, DialogHeader, useDialogContext} from '../../../ui';
import {EngineHandle, useEngine} from '../../../engine/engine-context';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {SelectField} from './dialog-fields';
import {LANGUAGES} from './languages';

function LanguageDialog({textLanguage, documentLanguage}: {textLanguage: number | null; documentLanguage: number | null}) {
  const {close} = useDialogContext();
  const engine = useEngine();
  const [text, setText] = useState(textLanguage);
  const [doc, setDoc] = useState(documentLanguage);
  const options = useMemo(() => LANGUAGES.map(([code, , native, english]) => ({value: code, label: native === english ? english : `${english} - ${native}`})), []);

  const apply = () => {
    if (text !== null && text !== textLanguage) void engine.client.call('put_TextPrLang', text);
    if (doc !== null && doc !== documentLanguage) void engine.client.call('asc_setDefaultLanguage', doc);
    close(true);
  };

  return (
    <Dialog size="sm">
      <DialogHeader>
        <Trans message="Language" />
      </DialogHeader>
      <DialogBody>
        <div className="flex flex-col gap-16">
          <SelectField label={<Trans message="Language of the selected text" />} value={text} onChange={setText} options={options} search />
          <SelectField label={<Trans message="Document language" />} value={doc} onChange={setDoc} options={options} search />
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="text" onClick={() => close(false)}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" onClick={apply}>
          <Trans message="OK" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

export async function openLanguageDialog(engine: EngineHandle) {
  const textLanguage = (engine.store.get('asc_onTextLanguage')?.[0] as number | undefined) ?? null;
  const documentLanguage = await engine.client.call<number>('asc_getDefaultLanguage');
  await openEngineDialog(engine, LanguageDialog, {textLanguage, documentLanguage: documentLanguage ?? null});
}
