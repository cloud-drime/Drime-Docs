import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {CheckIcon, CloseIcon} from '@drime-docs/icons';
import {message, Trans, useTrans} from '../../../i18n';
import {IconButton, TextField} from '../../../ui';
import {useEngine, type EngineHandle} from '../../../engine/engine-context';
import {type PickRequest, SELECTION_DIALOG, settlePick} from './range-picker';

const BAR_TOP = 52;

function frameTop(engine: EngineHandle) {
  const rect = engine.frame()?.getBoundingClientRect();
  return rect ? {top: rect.top + BAR_TOP, left: rect.left + rect.width / 2} : {top: 120, left: window.innerWidth / 2};
}

export function RangeBar({request}: {request: PickRequest}) {
  const engine = useEngine();
  const {trans} = useTrans();
  const [value, setValue] = useState(request.value);
  const [invalid, setInvalid] = useState(false);
  const [position, setPosition] = useState(() => frameTop(engine));
  const inputRef = useRef<HTMLInputElement>(null);
  const added = useRef(0);
  const valueRef = useRef(value);
  valueRef.current = value;

  useLayoutEffect(() => {
    const update = () => setPosition(frameTop(engine));
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [engine]);

  useEffect(() => {
    void engine.client.call('asc_setSelectionDialogMode', request.type, request.value).catch(() => {});
    const off = engine.store.subscribe('cell:formula-range', () => {
      const name = String((engine.store.get('cell:formula-range')?.[0] as {name?: string})?.name ?? '');
      if (!name) return;
      setInvalid(false);
      if (request.type !== SELECTION_DIALOG.function || !request.wizard) {
        setValue(name);
        return;
      }
      const input = inputRef.current;
      const text = valueRef.current;
      const start = Math.max(0, (input?.selectionStart ?? text.length) - added.current);
      const end = input?.selectionEnd ?? text.length;
      added.current = name.length;
      const next = text.slice(0, start) + name + text.slice(end);
      setValue(next);
      requestAnimationFrame(() => inputRef.current?.setSelectionRange(start + name.length, start + name.length));
      const values = [...request.wizard.values];
      values[request.wizard.index] = next;
      void engine.client.host('cellFormulaWizardRange', values, request.wizard.index).catch(() => {});
    });
    return () => {
      off();
      void engine.client.call('asc_setSelectionDialogMode', SELECTION_DIALOG.none).catch(() => {});
    };
  }, [engine, request]);

  const finish = (result: string | null) => settlePick(request, result);

  const confirm = async () => {
    const text = value.trim();
    if (request.type !== SELECTION_DIALOG.function) {
      const valid = await engine.client.host<boolean>('cellCheckRange', text, request.type).catch(() => false);
      if (!valid) {
        setInvalid(true);
        inputRef.current?.focus();
        return;
      }
    }
    finish(request.type === SELECTION_DIALOG.function ? value : text);
  };

  return createPortal(
    <div
      role="dialog"
      aria-label={trans(request.title)}
      data-range-picker
      className="docs-floating fixed z-popover flex -translate-x-1/2 items-center gap-6 rounded-2xl border border-divider bg-paper p-6 pl-14 text-main shadow-xl"
      style={{top: position.top, left: position.left}}
    >
      <span className="whitespace-nowrap text-sm text-muted">
        <Trans {...request.title} />
      </span>
      <TextField
        inputRef={inputRef}
        size="sm"
        autoFocus
        className="w-[260px]"
        aria-label={trans(request.title)}
        invalid={invalid}
        value={value}
        spellCheck={false}
        onFocus={() => {
          added.current = 0;
        }}
        onChange={event => {
          setInvalid(false);
          setValue(event.target.value);
        }}
        onKeyDown={event => {
          if (event.key === 'Enter') {
            event.preventDefault();
            void confirm();
          } else if (event.key === 'Escape') {
            event.preventDefault();
            finish(null);
          }
        }}
      />
      <IconButton size="sm" variant="flat" color="primary" aria-label={trans(message('Apply'))} onMouseDown={event => event.preventDefault()} onClick={() => void confirm()}>
        <CheckIcon />
      </IconButton>
      <IconButton size="sm" aria-label={trans(message('Cancel'))} onMouseDown={event => event.preventDefault()} onClick={() => finish(null)}>
        <CloseIcon />
      </IconButton>
    </div>,
    document.body,
  );
}
