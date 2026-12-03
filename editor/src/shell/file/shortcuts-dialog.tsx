import {Fragment, useMemo, useState} from 'react';
import {message, type MessageDescriptor, Trans, useTrans} from '../../i18n';
import {Dialog, DialogBody, DialogHeader, type ModifierNames, SearchField, useModifierNames, useScrollFade} from '../../ui';

export type ShortcutBinding = [key: string, ctrl: number, shift: number, alt: number, command: number, platform: '' | 'win' | 'mac'];

export interface ShortcutGroup {
  label: MessageDescriptor;
  rows: [action: string, label: MessageDescriptor][];
}

const KEY_NAMES: Record<string, string> = {
  BracketLeft: '[',
  BracketRight: ']',
  Period: '.',
  Comma: ',',
  KeyEqual: '=',
  KeyMinus: '-',
  KeySemicolon: ';',
  KeyBackquote: '`',
  NumpadPlus: 'Num +',
  NumpadMinus: 'Num -',
  NumpadDecimal: 'Num .',
  Numpad8: 'Num 8',
  ArrowLeft: '←',
  ArrowRight: '→',
  ArrowUp: '↑',
  ArrowDown: '↓',
  Backspace: '⌫',
};

const NAMED_KEYS: Record<string, [english: string, label: MessageDescriptor]> = {
  PageUp: ['Page Up', message('Page Up key')],
  PageDown: ['Page Down', message('Page Down key')],
  Escape: ['Esc', message('Esc key')],
  Delete: ['Del', message('Delete key')],
  Insert: ['Ins', message('Insert key')],
  Home: ['Home', message('Home key')],
  End: ['End', message('End key')],
  Enter: ['Enter', message('Enter key')],
  Space: ['Space', message('Space key')],
  Tab: ['Tab', message('Tab key')],
};

type Translate = (descriptor: MessageDescriptor) => string;

const isMac = /Mac|iPhone|iPad/.test(navigator.platform);

export function keyName(key: string, trans: Translate) {
  const named = NAMED_KEYS[key];
  if (named) {
    const text = trans(named[1]);
    return text === named[1].message ? named[0] : text;
  }
  return KEY_NAMES[key] ?? key.replace(/^Key/, '').replace(/^Digit/, '');
}

export function capsOf([key, ctrl, shift, alt, command]: ShortcutBinding, names: ModifierNames, trans: Translate): string[] {
  return [ctrl && (isMac ? 'Ctrl' : names.mod), command && (isMac ? '⌘' : 'Win'), alt && names.alt, shift && names.shift, keyName(key, trans)].filter(Boolean) as string[];
}

function combosOf(bindings: Record<string, ShortcutBinding[]>, action: string, names: ModifierNames, trans: Translate): string[][] {
  const all = bindings[action] ?? [];
  const here = all.filter(binding => !binding[5] || binding[5] === (isMac ? 'mac' : 'win'));
  const seen = new Set<string>();
  return here.map(binding => capsOf(binding, names, trans)).filter(caps => {
    const id = caps.join('+');
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

function KeyCaps({caps}: {caps: string[]}) {
  return (
    <span className="inline-flex items-center gap-4">
      {caps.map((cap, index) => (
        <Fragment key={index}>
          {index > 0 && <span className="text-[11px] leading-none text-muted">+</span>}
          <kbd className="inline-flex h-22 min-w-22 items-center justify-center whitespace-nowrap rounded border border-divider bg-alt px-6 font-mono text-xs leading-none text-main shadow-[inset_0_-1.5px_0_0_rgba(0,0,0,0.14)] dark:shadow-[inset_0_-1.5px_0_0_rgba(255,255,255,0.14)]">
            {cap}
          </kbd>
        </Fragment>
      ))}
    </span>
  );
}

export function ShortcutsDialog({groups, bindings}: {groups: ShortcutGroup[]; bindings: Record<string, ShortcutBinding[]>}) {
  const {trans} = useTrans();
  const [query, setQuery] = useState('');
  const fade = useScrollFade<HTMLDivElement>();

  const names = useModifierNames();
  const sections = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return groups
      .map(group => ({
        ...group,
        rows: group.rows
          .map(([action, label]) => ({action, label, combos: combosOf(bindings, action, names, trans)}))
          .filter(row => row.combos.length && (!needle || trans(row.label).toLowerCase().includes(needle) || row.combos.some(caps => caps.join(' + ').toLowerCase().includes(needle)))),
      }))
      .filter(group => group.rows.length);
  }, [groups, bindings, query, trans, names]);

  return (
    <Dialog size="lg">
      <DialogHeader>
        <Trans message="Keyboard shortcuts" />
      </DialogHeader>
      <DialogBody>
        <SearchField className="mb-16 !shadow-none" value={query} onChange={setQuery} placeholder={trans(message('Search shortcuts'))} autoFocus />
        <div ref={fade} className="docs-scrollbar docs-scroll-fade h-[min(60vh,560px)] space-y-20 overflow-y-auto">
          {sections.map(section => (
            <section key={section.label.message}>
              <h3 className="mb-8 text-xs font-semibold uppercase tracking-wide text-muted">
                <Trans {...section.label} />
              </h3>
              <div className="space-y-4">
                {section.rows.map(row => (
                  <div key={row.action} className="flex items-center justify-between gap-16 rounded-lg px-8 py-6 hover:bg-hover">
                    <span className="min-w-0 text-sm text-main">
                      <Trans {...row.label} />
                    </span>
                    <span className="flex flex-shrink-0 flex-wrap items-center justify-end gap-12">
                      {row.combos.map(caps => (
                        <KeyCaps key={caps.join('+')} caps={caps} />
                      ))}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          ))}
          {!sections.length && (
            <p className="py-20 text-center text-sm text-muted">
              <Trans message="No shortcuts found" />
            </p>
          )}
        </div>
      </DialogBody>
    </Dialog>
  );
}
