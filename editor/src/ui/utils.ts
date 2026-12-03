import {MutableRefObject, Ref, RefCallback, useCallback, useRef, useState} from 'react';

function assignRef<T>(ref: Ref<T> | undefined, value: T | null) {
  if (typeof ref === 'function') ref(value);
  else if (ref) (ref as MutableRefObject<T | null>).current = value;
}

export function mergeRefs<T>(...refs: (Ref<T> | undefined)[]): RefCallback<T> {
  return value => refs.forEach(ref => assignRef(ref, value));
}

export function useControllableState<T>(value: T | undefined, defaultValue: T, onChange?: (next: T) => void) {
  const [own, setOwn] = useState(defaultValue);
  const controlled = value !== undefined;
  const latest = useRef(onChange);
  latest.current = onChange;
  const set = useCallback(
    (next: T) => {
      if (!controlled) setOwn(next);
      latest.current?.(next);
    },
    [controlled],
  );
  return [controlled ? value : own, set] as const;
}

type Props = Record<string, unknown>;

export function mergeProps(outer: Props, inner: Props): Props {
  const merged: Props = {...outer, ...inner};
  for (const key of Object.keys(outer)) {
    const a = outer[key];
    const b = inner[key];
    if (typeof a === 'function' && typeof b === 'function' && /^on[A-Z]/.test(key)) {
      merged[key] = (...args: unknown[]) => {
        b(...args);
        a(...args);
      };
    } else if (key === 'className' && a && b) {
      merged[key] = `${b} ${a}`;
    } else if (key === 'style' && a && b) {
      merged[key] = {...(a as object), ...(b as object)};
    }
  }
  return merged;
}

export function textOf(node: unknown): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (typeof node === 'object' && 'props' in node) {
    const props = (node as {props: {children?: unknown; message?: string}}).props;
    return props.message ?? textOf(props.children);
  }
  return '';
}

const EXTERNAL_PROTOCOLS = ['http:', 'https:', 'mailto:'];
const SCHEME = /^[a-z][a-z0-9+.-]*:/i;
const BARE_HOST = /^[a-z0-9-]+(\.[a-z0-9-]+)+(?=[/?#:]|$)/i;

export function openExternal(url: string) {
  const text = String(url).trim();
  let parsed: URL;
  try {
    if (SCHEME.test(text)) parsed = new URL(text);
    else if (BARE_HOST.test(text)) parsed = new URL(`https://${text}`);
    else return;
  } catch {
    return;
  }
  if (!EXTERNAL_PROTOCOLS.includes(parsed.protocol)) return;
  window.open(parsed.href, '_blank', 'noopener,noreferrer');
}
