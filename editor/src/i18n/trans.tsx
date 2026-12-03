import {Fragment, isValidElement, memo, ReactNode} from 'react';
import {useI18n} from './i18n-context';
import {interpolate, MessageDescriptor} from './message';

const TOKEN = /<(\w+)>([\s\S]*?)<\/\1>|:([A-Za-z_]\w*)/g;

function render(template: string, values: NonNullable<MessageDescriptor['values']>): ReactNode {
  const nodes: ReactNode[] = [];
  let cursor = 0;
  for (const match of template.matchAll(TOKEN)) {
    const [whole, tag, inner, name] = match;
    const value = values[tag ?? name];
    let node: ReactNode;
    if (tag && typeof value === 'function') node = value(interpolate(inner, values));
    else if (name && name in values && typeof value !== 'function') node = isValidElement(value) ? value : String(value ?? '');
    else continue;
    nodes.push(template.slice(cursor, match.index), <Fragment key={nodes.length}>{node}</Fragment>);
    cursor = match.index! + whole.length;
  }
  nodes.push(template.slice(cursor));
  return nodes;
}

export const Trans = memo(function Trans({message: text, values}: MessageDescriptor) {
  const {translate} = useI18n();
  const template = translate({message: text});
  return <>{values ? render(template, values) : template}</>;
});
