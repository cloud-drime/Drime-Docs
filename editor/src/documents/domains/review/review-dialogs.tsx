import {useState} from 'react';
import {Button, ConfirmationDialog, Dialog, DialogBody, DialogFooter, DialogHeader, Radio, RadioGroup, toast, useDialogContext} from '../../../ui';
import {message, Trans} from '../../../i18n';
import type {EngineHandle} from '../../../engine/engine-context';
import type {CommandContext} from '../../../commands/command';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {storageNameOf} from '../../../shell/file/brand';

const COMPARE_CHAR_KEY = 'docs.compare.char';

function compareByWords(): boolean {
  try {
    return localStorage.getItem(COMPARE_CHAR_KEY) !== '1';
  } catch {
    return true;
  }
}

function CompareSettingsDialog() {
  const {close} = useDialogContext();
  const [words, setWords] = useState(compareByWords);
  return (
    <Dialog size="sm">
      <DialogHeader>
        <Trans message="Comparison settings" />
      </DialogHeader>
      <DialogBody>
        <RadioGroup orientation="vertical" size="sm" label={<Trans message="Show changes at" />}>
          <Radio name="docs-compare" value="char" checked={!words} onChange={() => setWords(false)}>
            <Trans message="Character level" />
          </Radio>
          <Radio name="docs-compare" value="word" checked={words} onChange={() => setWords(true)}>
            <Trans message="Word level" />
          </Radio>
        </RadioGroup>
      </DialogBody>
      <DialogFooter>
        <Button variant="text" onClick={() => close(undefined)}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" onClick={() => close(words)}>
          <Trans message="Save" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

export async function openCompareSettings(engine: EngineHandle) {
  const words = await openEngineDialog<object, boolean>(engine, CompareSettingsDialog, {});
  if (words === undefined) return;
  try {
    localStorage.setItem(COMPARE_CHAR_KEY, words ? '0' : '1');
  } catch {}
}

export async function pickAndCompare(context: CommandContext, kind: 'compare' | 'combine') {
  const {engine} = context;
  const {files} = engine.host;
  if (!files.pick) return;
  const values = {storage: storageNameOf(engine.host)};
  const title = kind === 'compare' ? message('Compare with a document from :storage', {values}) : message('Combine with a document from :storage', {values});
  const picked = await files.pick({kind: 'document', title, excludeFileId: engine.fileId});
  engine.restoreFocus();
  const file = picked?.files[0];
  if (!file) return;
  try {
    const config = await engine.host.engine.signConfig({fileId: file.id, documentType: 'word', lang: 'en', mode: 'view', purpose: 'compare'});
    await engine.client.host('reviewCompare', {kind, url: config.document.url, token: config.compareToken ?? config.token, words: compareByWords()});
  } catch {
    toast.danger(message('Could not open this document for comparison'));
  }
}

export async function confirmTrackForEveryone(engine: EngineHandle): Promise<boolean> {
  const confirmed = await openEngineDialog(engine, ConfirmationDialog, {
    title: <Trans message="Enable track changes for everyone?" />,
    body: <Trans message="Track changes will be turned on for everyone with full access, and will stay on the next time anyone opens the document." />,
    confirm: <Trans message="Enable" />,
  });
  return !!confirmed;
}

export async function askAcceptBeforeCompare(engine: EngineHandle): Promise<boolean> {
  const confirmed = await openEngineDialog(engine, ConfirmationDialog, {
    title: <Trans message="Compare documents" />,
    body: <Trans message="To compare the documents, all their tracked changes are treated as accepted. Do you want to continue?" />,
    confirm: <Trans message="Continue" />,
  });
  return !!confirmed;
}
