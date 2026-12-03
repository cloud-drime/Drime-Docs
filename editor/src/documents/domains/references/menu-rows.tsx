import {useEffect, useState} from 'react';
import clsx from 'clsx';
import {Trans} from '../../../i18n';
import {MENU_ROW_RADIUS} from '../../../ui';
import {CheckIcon} from '@drime-docs/icons';
import {ColorPicker} from '../../../shell/color/color-picker';
import {useCommand, useCommandRunner} from '../../../commands/command-context';
import {useEngine, useEngineValue} from '../../../engine/engine-context';
import {FormRole, toHex, toRgb} from './asc';
import {FORM_ROLE_EVENT} from './commands';

const ROW = clsx('flex h-40 w-full items-center gap-12 px-10 text-left text-sm text-main outline-none whitespace-nowrap disabled:opacity-40 enabled:hover:bg-hover focus-visible:bg-hover', MENU_ROW_RADIUS);

const SPACER = <span className="h-20 w-20 flex-shrink-0" />;

export function TocLevelRows({close}: {close: () => void}) {
  const engine = useEngine();
  const run = useCommandRunner();
  const {enabled} = useCommand('references.toc-add-text');
  const [levels, setLevels] = useState<{end: number; current: number} | null>(null);

  useEffect(() => {
    let cancelled = false;
    void engine.client.host<{end: number; current: number}>('refsTocLevels').then(result => {
      if (!cancelled) setLevels(result);
    });
    return () => {
      cancelled = true;
    };
  }, [engine]);

  if (!levels) return null;
  const count = Math.max(levels.end || 3, levels.current + 1);
  const rows = [-1, ...Array.from({length: count}, (_, level) => level)];

  return (
    <>
      {rows.map(level => (
        <button
          key={level}
          type="button"
          role="menuitemradio"
          aria-checked={level === levels.current || (level === -1 && levels.current < 0)}
          disabled={!enabled}
          className={ROW}
          onClick={() => {
            close();
            run('references.toc-add-text', level);
          }}
        >
          {SPACER}
          <span className="min-w-0 flex-auto">{level < 0 ? <Trans message="Do not show in table of contents" /> : <Trans message="Level :level" values={{level: level + 1}} />}</span>
          {(level === levels.current || (level === -1 && levels.current < 0)) && <CheckIcon size="sm" className="flex-shrink-0" />}
        </button>
      ))}
    </>
  );
}

export function HighlightColorRow({close}: {close: () => void}) {
  const engine = useEngine();
  const color = useEngineValue('docs:refs:sdt-global', args => toHex((args[0] as {color: [number, number, number] | null} | undefined)?.color) ?? '', '');
  return (
    <ColorPicker value={color || null} onChange={hex => void engine.client.host('refsHighlight', true, toRgb(hex))} onDone={close} />
  );
}

const sameRoles = (a: FormRole[], b: FormRole[]) => JSON.stringify(a) === JSON.stringify(b);

export function RoleRows({close, mode}: {close: () => void; mode: 'insert' | 'preview'}) {
  const engine = useEngine();
  const run = useCommandRunner();
  const roles = useEngineValue('docs:refs:roles', args => (args[0] as FormRole[]) ?? [], [] as FormRole[], sameRoles);
  const current = useEngineValue(FORM_ROLE_EVENT, args => args[0] as string | undefined, undefined);
  const active = current ?? roles[roles.length - 1]?.name;

  return (
    <>
      {roles.map(role => (
        <button
          key={role.name}
          type="button"
          role="menuitemradio"
          aria-checked={mode === 'insert' && role.name === active}
          className={ROW}
          onClick={() => {
            close();
            if (mode === 'preview') {
              run('references.form-preview', role.name);
            } else {
              engine.store.set(FORM_ROLE_EVENT, role.name);
              void engine.client.host('refsSetFormRole', role.name);
            }
          }}
        >
          <span className="flex h-20 w-20 flex-shrink-0 items-center justify-center">
            <span className="h-[12px] w-[12px] rounded" style={{background: toHex(role.color) ?? 'transparent'}} />
          </span>
          <span className="min-w-0 flex-auto">{role.name || <Trans message="Anyone" />}</span>
          {mode === 'insert' && role.name === active && <CheckIcon size="sm" className="flex-shrink-0" />}
        </button>
      ))}
    </>
  );
}
