import type {ReactElement} from 'react';

export type MessageValue = string | number | null | undefined | ReactElement | ((parts: string) => ReactElement);

export interface MessageDescriptor {
  message: string;
  values?: Record<string, MessageValue>;
}

export function message(text: string, options?: Omit<MessageDescriptor, 'message'>): MessageDescriptor {
  return {...options, message: text};
}

const PLACEHOLDER = /:([A-Za-z_]\w*)/g;

export function interpolate(template: string, values?: MessageDescriptor['values']): string {
  if (!values) return template;
  return template.replace(PLACEHOLDER, (match, name: string) => {
    if (!(name in values)) return match;
    const value = values[name];
    if (value == null) return '';
    return typeof value === 'string' || typeof value === 'number' ? String(value) : match;
  });
}
