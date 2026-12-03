import {useEffect, useMemo, useRef, useState} from 'react';
import clsx from 'clsx';
import {message, Trans, useTrans} from '../../../i18n';
import {DialogTrigger, Tooltip} from '../../../ui';
import {useEngine, useEngineCall, useEngineValue} from '../../../engine/engine-context';
import {OfficePopoverSurface} from '../../../shell/toolbar/office-popover-surface';
import {TABLE_STYLE_GROUP_ORDER, tableProps, tableStyleGroup, type TableStyleGroup} from './table-wire';

interface TableStylePreview {
  id: string;
  name: string;
  type: number;
  image: string;
}

const NO_STYLES: TableStylePreview[] = [];

const GROUP_LABELS: Record<TableStyleGroup, ReturnType<typeof message> | null> = {
  custom: message('Custom'),
  plain: message('Plain tables'),
  grid: message('Grid tables'),
  list: message('List tables'),
  lined: message('Bordered and lined tables'),
  other: null,
};

const NAME_PARTS: [string, ReturnType<typeof message>][] = [
  ['Table Grid', message('Table grid')],
  ['Plain Table', message('Plain table')],
  ['Grid Table', message('Grid table')],
  ['List Table', message('List table')],
  ['Light', message('Light')],
  ['Dark', message('Dark')],
  ['Colorful', message('Colorful')],
  ['Accent', message('Accent')],
  ['Bordered & Lined', message('Bordered & lined')],
  ['Bordered', message('Bordered')],
  ['Lined', message('Lined')],
];

export function TableStyleGallery({currentId, disabled}: {currentId: string | null; disabled?: boolean}) {
  const engine = useEngine();
  const call = useEngineCall();
  const {trans} = useTrans();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const styles = useEngineValue('docs:tables:styles', args => args[0] as TableStylePreview[], NO_STYLES);
  const [fallbackImage, setFallbackImage] = useState<string | null>(null);

  useEffect(() => {
    void engine.client.host('tablesGenerateStyles').catch(() => {});
  }, [engine]);

  const current = styles.find(style => style.id === currentId);
  useEffect(() => {
    setFallbackImage(null);
    if (current || !currentId) return;
    let alive = true;
    engine.client
      .host<TableStylePreview | null>('tablesStylePreview', currentId)
      .then(preview => {
        if (alive && preview) setFallbackImage(preview.image);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [engine, currentId, current]);

  const groups = useMemo(() => {
    const byGroup = new Map<TableStyleGroup, TableStylePreview[]>();
    styles.forEach(style => {
      const group = tableStyleGroup(style.name, style.type);
      byGroup.set(group, [...(byGroup.get(group) ?? []), style]);
    });
    return TABLE_STYLE_GROUP_ORDER.flatMap(group => {
      const items = byGroup.get(group);
      return items?.length ? [{group, items}] : [];
    });
  }, [styles]);

  const localize = (name: string) =>
    NAME_PARTS.reduce((result, [english, translated]) => result.replace(english, trans(translated)), name);

  const pick = (id: string) => {
    setOpen(false);
    void call('tblApply', tableProps({TableStyle: id}));
    engine.focus();
  };

  const image = current?.image ?? fallbackImage;

  return (
    <DialogTrigger type="popover" placement="bottom-end" offset={6} isOpen={open} onOpenChange={setOpen} triggerRef={triggerRef} moveFocusToDialog={false} onClose={() => engine.focus()}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-expanded={open}
        aria-label={trans(message('Select from template'))}
        className={clsx('docs-press flex w-full items-center gap-12 rounded-xl border border-divider p-8 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-40', open ? 'bg-hover' : 'enabled:hover:bg-hover')}
        onClick={() => setOpen(value => !value)}
      >
        {image ? <img src={image} alt="" width={72} height={52} className="flex-shrink-0 rounded-[4px]" /> : <span className="h-[52px] w-[72px] flex-shrink-0 rounded-[4px] border border-divider" />}
        <span className="min-w-0 flex-auto truncate">{current ? localize(current.name) : <Trans message="Select from template" />}</span>
      </button>
      <OfficePopoverSurface className="!p-12" width={520}>
        {styles.length === 0 && (
          <div className="px-8 py-24 text-center text-sm text-muted">
            <Trans message="No templates" />
          </div>
        )}
        <div className="flex flex-col gap-14">
          {groups.map(({group, items}) => (
            <div key={group}>
              {GROUP_LABELS[group] && (
                <div className="mb-8 text-xs font-semibold text-muted">
                  <Trans {...GROUP_LABELS[group]!} />
                </div>
              )}
              <div className="flex flex-wrap gap-6">
                {items.map(style => (
                  <Tooltip key={style.id} label={localize(style.name)} placement="top">
                    <button
                      type="button"
                      aria-label={localize(style.name)}
                      aria-pressed={style.id === currentId}
                      className={clsx('docs-press rounded-lg p-4 outline-none focus-visible:ring-2 focus-visible:ring-primary/40', style.id === currentId ? 'bg-selected' : 'hover:bg-hover')}
                      onClick={() => pick(style.id)}
                    >
                      <img src={style.image} alt="" width={72} height={52} className="block rounded-[4px]" />
                    </button>
                  </Tooltip>
                ))}
              </div>
            </div>
          ))}
        </div>
      </OfficePopoverSurface>
    </DialogTrigger>
  );
}
