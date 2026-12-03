import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import clsx from 'clsx';
import {RenameIcon} from '@drime-docs/icons';
import {message} from '../i18n';
import {toast, Tooltip} from '../ui';
import {type DocsFile, useDocsHost} from '../host';
import {useEditorMode} from '../commands/command-context';
import {useEngine} from '../engine/engine-context';

const BOX = 'inline-flex h-24 min-w-0 max-w-[min(420px,100%)] items-center gap-6 rounded-[8px] px-8 text-[15px] font-semibold leading-[24px] text-main';

export function FileNameField({file, onRenamed}: {file: DocsFile; onRenamed: (name: string) => void}) {
  const host = useDocsHost();
  const engine = useEngine();
  const readOnly = useEditorMode() === 'view' || file.canEdit === false;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(file.name);
  const [busy, setBusy] = useState(false);
  const fieldRef = useRef<HTMLSpanElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const settled = useRef(false);

  useEffect(() => setDraft(file.name), [file.name]);

  const commit = async () => {
    if (settled.current) return;
    settled.current = true;
    const next = draft.trim();
    if (!next || next === file.name) {
      setDraft(file.name);
      setEditing(false);
      return;
    }
    setBusy(true);
    try {
      await host.files.rename(file.id, next);
      onRenamed(next);
      toast(message('Renamed to ":name"', {values: {name: next}}));
    } catch {
      toast.danger(message('Could not rename the file'));
      setDraft(file.name);
    } finally {
      setBusy(false);
      setEditing(false);
    }
  };

  const cancel = () => {
    settled.current = true;
    setDraft(file.name);
    setEditing(false);
  };

  const commitRef = useRef(commit);
  commitRef.current = commit;

  useLayoutEffect(() => {
    if (!editing) return;
    settled.current = false;
    const input = inputRef.current;
    if (!input) return;
    input.focus();
    const dot = input.value.lastIndexOf('.');
    if (dot > 0) input.setSelectionRange(0, dot);
    else input.select();
  }, [editing]);

  useEffect(() => {
    if (!editing) return;
    const onPointerDown = (event: Event) => {
      if (!fieldRef.current?.contains(event.target as Node)) void commitRef.current();
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
  }, [editing]);

  if (editing) {
    return (
      <span ref={fieldRef} data-file-name-editing className={clsx(BOX, 'bg-hover ring-2 ring-primary')}>
        <span className="inline-grid min-w-0">
          <span aria-hidden className="invisible col-start-1 row-start-1 overflow-hidden whitespace-pre">
            {draft || ' '}
          </span>
          <input
            ref={inputRef}
            size={1}
            value={draft}
            disabled={busy}
            onChange={event => setDraft(event.target.value)}
            onBlur={() => void commitRef.current()}
            onKeyDown={event => {
              if (event.key === 'Enter') {
                event.preventDefault();
                void commitRef.current();
                engine.focus();
              } else if (event.key === 'Escape') {
                event.preventDefault();
                cancel();
                engine.focus();
              }
            }}
            className="col-start-1 row-start-1 m-0 h-24 w-full min-w-0 appearance-none border-0 bg-transparent p-0 text-[15px] font-semibold leading-[24px] text-main outline-none"
          />
        </span>
        <RenameIcon size="sm" className="flex-shrink-0 text-muted" />
      </span>
    );
  }

  if (readOnly) {
    return (
      <Tooltip label={file.name} placement="bottom">
        <span data-file-name-static className={BOX}>
          <span className="truncate">{file.name}</span>
          <RenameIcon size="sm" className="invisible flex-shrink-0" />
        </span>
      </Tooltip>
    );
  }

  return (
    <Tooltip label={file.name} placement="bottom">
      <button type="button" data-file-name onClick={() => setEditing(true)} className={clsx(BOX, 'group transition-colors hover:bg-hover')}>
        <span className="truncate">{file.name}</span>
        <RenameIcon size="sm" className="flex-shrink-0 text-muted opacity-0 transition-opacity group-hover:opacity-100" />
      </button>
    </Tooltip>
  );
}
