import React, {useEffect, useMemo, useState} from 'react';
import clsx from 'clsx';
import {message, MessageDescriptor, Trans, useTrans} from '../../../i18n';
import {MENU_ROW_RADIUS, Tooltip} from '../../../ui';
import {EngineHandle, useEngine, useEngineValue} from '../../../engine/engine-context';
import {BULLET_PRESETS, MULTILEVEL_PRESETS, NUMBER_PRESETS} from './list-presets';
import {isDrawable, ListPresetPreview} from './list-previews';
import {requestPreview} from './home-state';
import {CARD_HEIGHT, CARD_WIDTH, GRID_COLUMNS, GRID_GAP, type ListKind, pushRecent, readRecent, REMOVE_LIST} from './list-controls';

const GROUP_LABELS: Record<ListKind, {library: MessageDescriptor; document: MessageDescriptor}> = {
  0: {library: message('Bullet library'), document: message('Document bullets')},
  1: {library: message('Numbering library'), document: message('Document numbering formats')},
  2: {library: message('List library'), document: message('Lists in current document')},
};

const RECENTLY_USED = message('Recently used');

const BULLET_TIPS: MessageDescriptor[] = [
  message('None'),
  message('Filled round bullets'),
  message('Hollow round bullets'),
  message('Filled square bullets'),
  message('Star bullets'),
  message('Arrow bullets'),
  message('Checkmark bullets'),
  message('Filled rhombus bullets'),
  message('Dash bullets'),
];

interface ListPatterns {
  singleBullet?: unknown[];
  singleNumbering?: unknown[];
  multiLevel?: unknown[];
}

function useLibrary(kind: ListKind): string[] {
  const library = useEngineValue('docs:home:list-library', args => args[0] as {numbers: string[] | null; multi: string[] | null}, {numbers: null, multi: null});
  return useMemo(() => {
    if (kind === 0) return BULLET_PRESETS;
    if (kind === 1) return [...NUMBER_PRESETS, ...(library.numbers ?? [])];
    return library.multi ? [...MULTILEVEL_PRESETS.slice(0, 6), ...library.multi] : MULTILEVEL_PRESETS;
  }, [kind, library]);
}

function useDocumentPatterns(kind: ListKind): string[] {
  return useEngineValue(
    'asc_updateListPatterns',
    args => {
      const data = args[0] as ListPatterns | undefined;
      const list = (kind === 0 ? data?.singleBullet : kind === 1 ? data?.singleNumbering : data?.multiLevel) ?? [];
      return list.map(item => (typeof item === 'string' ? item : JSON.stringify(item)));
    },
    [] as string[],
  );
}

const pictures = new Map<string, string | null>();

function usePictures(engine: EngineHandle, kind: ListKind, infos: string[]) {
  const [, force] = useState(0);
  useEffect(() => {
    const missing = infos.filter(info => !pictures.has(`${kind}:${info}`));
    if (!missing.length) return;
    let cancelled = false;
    void requestPreview(engine, 'homeRenderListPreviews', kind, missing).then(images => {
      missing.forEach((info, index) => pictures.set(`${kind}:${info}`, images[index] ?? null));
      if (!cancelled) force(n => n + 1);
    });
    return () => {
      cancelled = true;
    };
  }, [engine, kind, infos]);
  return (info: string) => pictures.get(`${kind}:${info}`) ?? null;
}

export function ListPresets({kind, close}: {kind: ListKind; close: () => void}) {
  const engine = useEngine();
  const {trans} = useTrans();
  const library = useLibrary(kind);
  const documents = useDocumentPatterns(kind);
  const [recents, setRecents] = useState(() => readRecent(kind));
  const labels = GROUP_LABELS[kind];
  const groups = useMemo(() => {
    const out: {label: MessageDescriptor; items: string[]}[] = [];
    if (recents.length) out.push({label: RECENTLY_USED, items: recents});
    out.push({label: labels.library, items: library});
    if (documents.length) out.push({label: labels.document, items: documents});
    return out;
  }, [recents, library, documents, labels]);
  const all = useMemo(() => groups.flatMap(group => group.items), [groups]);
  const undrawable = useMemo(() => all.filter(info => !isDrawable(info)), [all]);
  const picture = usePictures(engine, kind, undrawable);
  const [selected, setSelected] = useState<boolean[]>([]);

  useEffect(() => {
    void engine.client.host<boolean[]>('homeListIsPreset', all, kind !== 2).then(setSelected);
  }, [engine, all, kind]);

  const pick = (info: string) => {
    close();
    pushRecent(kind, info);
    setRecents(readRecent(kind));
    void engine.client.host('homeListSelect', info);
  };

  let cursor = 0;
  return (
    <div className="flex flex-col gap-4" data-list-grid={kind}>
      {groups.map(group => (
        <div key={trans(group.label)}>
          {groups.length > 1 && (
            <div className="px-2 pb-6 pt-2 text-xs text-muted">
              <Trans {...group.label} />
            </div>
          )}
          <div className="grid" style={{gridTemplateColumns: `repeat(${GRID_COLUMNS}, ${CARD_WIDTH}px)`, gap: GRID_GAP}}>
            {group.items.map((info, index) => {
              const position = cursor++;
              const tip = kind === 0 && group.label === labels.library ? BULLET_TIPS[index] : undefined;
              const none = info === REMOVE_LIST;
              const drawable = isDrawable(info);
              const image = drawable ? null : picture(info);
              const button = (
                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={!!selected[position]}
                  aria-label={none ? trans(message('None')) : tip ? trans(tip) : trans(message('List preset'))}
                  data-preset={info}
                  className={clsx(
                    'flex items-center justify-center border text-main outline-none transition-colors focus-visible:bg-hover',
                    MENU_ROW_RADIUS,
                    selected[position] ? 'border-transparent bg-selected' : 'border-divider hover:bg-hover',
                  )}
                  style={{width: CARD_WIDTH, height: CARD_HEIGHT}}
                  onClick={() => pick(info)}
                >
                  {none ? (
                    <span className="text-xs text-muted">
                      <Trans message="None" />
                    </span>
                  ) : drawable ? (
                    <ListPresetPreview info={info} multilevel={kind === 2} />
                  ) : (
                    image && <img src={image} alt="" className="pointer-events-none h-full w-full select-none object-contain dark:invert" draggable={false} />
                  )}
                </button>
              );
              return tip ? (
                <Tooltip key={info} label={<Trans {...tip} />} placement="right">
                  {button}
                </Tooltip>
              ) : (
                <React.Fragment key={info + position}>{button}</React.Fragment>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
