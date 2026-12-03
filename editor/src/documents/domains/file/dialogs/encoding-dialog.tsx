import {useEffect, useRef, useState} from 'react';
import {Trans} from '../../../../i18n';
import {Button, Dialog, DialogBody, DialogFooter, DialogHeader, Option, type PrimitiveValue, Select, useDialogContext} from '../../../../ui';
import {useEngine} from '../../../../engine/engine-context';

const UTF8_LCID = 65001;

interface Encoding {
  codePage: number;
  name: string;
  lcid: number;
}

interface Props {
  mode: 'open' | 'save';
  recommended?: number;
}

export function EncodingDialog({mode, recommended = -1}: Props) {
  const {close} = useDialogContext();
  const engine = useEngine();
  const [encodings, setEncodings] = useState<Encoding[]>([]);
  const [codePage, setCodePage] = useState<number | null>(null);
  const [preview, setPreview] = useState('');
  const pending = useRef('');

  useEffect(() => {
    void engine.client.host<Encoding[]>('fileEncodings').then(list => {
      setEncodings(list);
      const utf8 = list.find(item => item.lcid === UTF8_LCID) ?? list[0];
      setCodePage(recommended !== -1 && recommended !== undefined && list.some(item => item.codePage === recommended) ? recommended : (utf8?.codePage ?? null));
    });
  }, [engine, recommended]);

  useEffect(() => {
    if (mode !== 'open' || codePage === null) return;
    const token = `preview-${Date.now()}`;
    pending.current = token;
    const off = engine.client.onLifecycle(raw => {
      const message = raw as unknown as {type: string; token?: string; text?: string};
      if (message.type === 'file:text-preview' && message.token === pending.current) setPreview(message.text ?? '');
    });
    void engine.client.host('fileTextPreview', token, codePage);
    return off;
  }, [engine, mode, codePage]);

  return (
    <Dialog size="md">
      <DialogHeader hideDismissButton={mode === 'open'}>
        {mode === 'open' ? <Trans message="Open this text file" /> : <Trans message="Download as plain text" />}
      </DialogHeader>
      <DialogBody>
        <Select
          label={<Trans message="Encoding" />}
          selectedValue={codePage ?? undefined}
          onSelectionChange={(value: PrimitiveValue) => setCodePage(Number(value))}
          showSearchField
        >
          {encodings.map(item => (
            <Option key={item.codePage} value={item.codePage}>
              {item.name}
            </Option>
          ))}
        </Select>
        {mode === 'open' && (
          <pre className="docs-scrollbar mt-14 max-h-200 overflow-auto rounded-lg bg-alt p-10 text-xs text-main">{preview}</pre>
        )}
      </DialogBody>
      <DialogFooter>
        {mode === 'save' && (
          <Button variant="outline" onClick={() => close()}>
            <Trans message="Cancel" />
          </Button>
        )}
        <Button variant="flat" color="primary" disabled={codePage === null} onClick={() => close(codePage)}>
          {mode === 'open' ? <Trans message="Open" /> : <Trans message="Download" />}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
