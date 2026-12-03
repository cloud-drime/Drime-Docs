import {InputHTMLAttributes, useRef, useState} from 'react';

const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

export function parseHexColor(text: string): string | null {
  const match = HEX.exec(text.trim());
  if (!match) return null;
  const digits = match[1].length === 3 ? [...match[1]].map(c => c + c).join('') : match[1];
  return `#${digits.toLowerCase()}`;
}

const digitsOf = (text: string) => text.replace(/[^0-9a-f]/gi, '').slice(0, 6);

export interface HexColorFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'defaultValue' | 'onChange' | 'color'> {
  color: string;
  onChange?: (hex: string) => void;
  onCommit?: (hex: string) => void;
}

interface Edit {
  from: string;
  live: string | null;
}

export function HexColorField({color, onChange, onCommit, onFocus, onBlur, onKeyDown, onMouseDown, onMouseUp, ...rest}: HexColorFieldProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const edit = useRef<Edit | null>(null);
  const selectOnRelease = useRef(false);
  const current = parseHexColor(color || '');
  const shownDigits = current ? current.slice(1) : digitsOf(color || '');

  const begin = () => {
    edit.current = {from: color, live: null};
  };

  const type = (text: string) => {
    const digits = digitsOf(text);
    if (!edit.current) begin();
    setDraft(digits);
    const hex = parseHexColor(digits);
    if (hex && hex !== (edit.current!.live ?? current)) {
      edit.current!.live = hex;
      onChange?.(hex);
    }
  };

  const finish = (keep: boolean) => {
    const pending = edit.current;
    edit.current = null;
    const typed = draft;
    setDraft(null);
    if (!pending || typed === null) return;
    const hex = keep ? parseHexColor(typed) : null;
    const live = pending.live ?? current;
    if (hex) {
      if (hex !== live) onChange?.(hex);
      onCommit?.(hex);
      return;
    }
    const from = parseHexColor(pending.from);
    if (from && from !== live) onChange?.(from);
  };

  return (
    <input
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      {...rest}
      type="text"
      value={draft ?? shownDigits}
      onMouseDown={event => {
        selectOnRelease.current = document.activeElement !== event.currentTarget;
        onMouseDown?.(event);
      }}
      onMouseUp={event => {
        if (selectOnRelease.current) event.preventDefault();
        selectOnRelease.current = false;
        onMouseUp?.(event);
      }}
      onFocus={event => {
        begin();
        event.currentTarget.select();
        onFocus?.(event);
      }}
      onChange={event => type(event.target.value)}
      onPaste={event => {
        const pasted = event.clipboardData.getData('text');
        if (!parseHexColor(pasted)) return;
        event.preventDefault();
        type(pasted);
      }}
      onKeyDown={event => {
        if (event.key === 'Enter') {
          finish(true);
          begin();
          const input = event.currentTarget;
          requestAnimationFrame(() => input.select());
        } else if (event.key === 'Escape' && draft !== null) {
          finish(false);
          begin();
        }
        onKeyDown?.(event);
      }}
      onBlur={event => {
        selectOnRelease.current = false;
        finish(true);
        onBlur?.(event);
      }}
    />
  );
}
