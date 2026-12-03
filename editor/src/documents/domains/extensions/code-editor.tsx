import {KeyboardEvent, ReactNode, UIEvent, useMemo, useRef} from 'react';
import clsx from 'clsx';

const KEYWORDS = new Set([
  'var', 'let', 'const', 'function', 'return', 'if', 'else', 'for', 'while', 'do', 'break', 'continue', 'switch', 'case',
  'default', 'new', 'try', 'catch', 'finally', 'throw', 'typeof', 'instanceof', 'in', 'of', 'this', 'true', 'false', 'null',
  'undefined',
]);

const TOKEN = /(\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|('(?:\\.|[^'\\\n])*'?|"(?:\\.|[^"\\\n])*"?|`(?:\\.|[^`\\])*`?)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)/g;

const TOKEN_CLASS = {
  comment: 'text-muted italic',
  string: 'text-positive-darker dark:text-positive',
  number: 'text-warning',
  keyword: 'text-primary-dark dark:text-primary-light',
  api: 'text-danger-darker dark:text-danger-lighter',
};

function highlight(code: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let last = 0;
  for (const match of code.matchAll(TOKEN)) {
    const index = match.index ?? 0;
    if (index > last) nodes.push(code.slice(last, index));
    const [text, comment, string, number, word] = match;
    const kind = comment ? 'comment' : string ? 'string' : number ? 'number' : word && KEYWORDS.has(word) ? 'keyword' : word === 'Api' ? 'api' : null;
    nodes.push(kind ? <span key={index} className={TOKEN_CLASS[kind]}>{text}</span> : text);
    last = index + text.length;
  }
  if (last < code.length) nodes.push(code.slice(last));
  return nodes;
}

const INDENT = '  ';

interface Props {
  value: string;
  onChange: (value: string) => void;
  label: string;
  disabled?: boolean;
  className?: string;
}

export function CodeEditor({value, onChange, label, disabled, className}: Props) {
  const layer = useRef<HTMLPreElement>(null);
  const gutter = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const tokens = useMemo(() => highlight(value), [value]);
  const lines = useMemo(() => value.split('\n').length, [value]);

  const follow = (event: UIEvent<HTMLTextAreaElement>) => {
    const {scrollTop, scrollLeft} = event.currentTarget;
    if (layer.current) {
      layer.current.scrollTop = scrollTop;
      layer.current.scrollLeft = scrollLeft;
    }
    if (gutter.current) gutter.current.scrollTop = scrollTop;
  };

  const replace = (start: number, end: number, text: string, caret: number) => {
    const next = value.slice(0, start) + text + value.slice(end);
    onChange(next);
    requestAnimationFrame(() => area.current?.setSelectionRange(caret, caret));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    const {selectionStart: start, selectionEnd: end} = event.currentTarget;
    if (event.key === 'Tab' && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      replace(start, end, INDENT, start + INDENT.length);
    } else if (event.key === 'Enter' && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const lineStart = value.lastIndexOf('\n', start - 1) + 1;
      const indent = /^[ \t]*/.exec(value.slice(lineStart, start))?.[0] ?? '';
      const extra = /[{([]\s*$/.test(value.slice(lineStart, start)) ? INDENT : '';
      event.preventDefault();
      replace(start, end, `\n${indent}${extra}`, start + 1 + indent.length + extra.length);
    }
  };

  return (
    <div className={clsx('flex min-h-0 overflow-hidden rounded-xl bg-alt font-mono text-[13px] leading-[20px]', className)}>
      <div ref={gutter} aria-hidden className="w-[44px] flex-shrink-0 select-none overflow-hidden py-10 pr-10 text-right text-muted">
        {Array.from({length: lines}, (_, index) => (
          <div key={index}>{index + 1}</div>
        ))}
        <div className="h-[20px]" />
      </div>
      <div className="relative min-w-0 flex-auto">
        <pre ref={layer} aria-hidden className="pointer-events-none absolute inset-0 m-0 overflow-hidden whitespace-pre p-10 font-mono text-main">
          {tokens}
          {'\n'}
        </pre>
        <textarea
          ref={area}
          aria-label={label}
          value={value}
          disabled={disabled}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          wrap="off"
          onChange={event => onChange(event.target.value)}
          onKeyDown={onKeyDown}
          onScroll={follow}
          className="docs-scrollbar absolute inset-0 m-0 h-full w-full resize-none overflow-auto whitespace-pre bg-transparent p-10 font-mono text-transparent caret-[rgb(var(--docs-fg-base))] outline-none selection:bg-primary/20 disabled:opacity-60"
        />
      </div>
    </div>
  );
}
