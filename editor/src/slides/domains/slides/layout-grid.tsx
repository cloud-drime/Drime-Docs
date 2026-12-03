import clsx from 'clsx';
import {Trans} from '../../../i18n';
import {type SlideLayout, useCurrentLayoutIndex, useSlideLayouts} from '../slide-state';
import {layoutName} from './layout-names';

function layoutLabel(name: string) {
  const known = layoutName(name);
  return known ? <Trans {...known} /> : name;
}

export function LayoutGrid({columns = 3, onPick}: {columns?: number; onPick: (layout: SlideLayout) => void}) {
  const layouts = useSlideLayouts();
  const current = useCurrentLayoutIndex();
  if (!layouts.length) {
    return (
      <div className="flex h-[120px] items-center justify-center text-sm text-muted">
        <Trans message="Loading layouts…" />
      </div>
    );
  }
  return (
    <div className="grid gap-10" style={{gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`}} data-slide-layouts>
      {layouts.map(layout => (
        <button
          key={layout.index}
          type="button"
          data-layout-index={layout.index}
          aria-pressed={current === layout.index}
          className="docs-press group flex min-w-0 flex-col items-stretch gap-6 rounded-xl p-4 text-left outline-none hover:bg-hover focus-visible:bg-hover"
          onMouseDown={event => event.preventDefault()}
          onClick={() => onPick(layout)}
        >
          <span
            className={clsx(
              'block overflow-hidden rounded-lg border bg-white transition-shadow',
              current === layout.index ? 'border-transparent ring-2 ring-primary' : 'border-divider',
            )}
            style={{aspectRatio: layout.width && layout.height ? `${layout.width} / ${layout.height}` : '16 / 9'}}
          >
            {layout.image && <img src={layout.image} alt="" draggable={false} className="block h-full w-full object-cover" />}
          </span>
          <span className="truncate px-2 text-center text-xs text-muted group-hover:text-main">{layoutLabel(layout.name)}</span>
        </button>
      ))}
    </div>
  );
}
