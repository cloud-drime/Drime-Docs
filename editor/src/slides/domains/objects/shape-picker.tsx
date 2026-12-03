import {PointerEvent as ReactPointerEvent, ReactNode, useRef, useState} from 'react';
import clsx from 'clsx';
import {message, type MessageDescriptor, Trans, useTrans} from '../../../i18n';
import {PillTabs, Tooltip} from '../../../ui';
import {useEngine} from '../../../engine/engine-context';
import {ShapePreview} from '../../../media/galleries';
import {SHAPE_LABELS} from '../../../media/shape-labels.generated';
import {SHAPE_PRESET_GROUPS} from '../../../media/shape-groups';
import {readRecentShapes, rememberShape} from '../../../media/recent-shapes';

export type ShapeSection = 'shapes' | 'arrows' | 'callouts' | 'equation';

const group = (id: string) => SHAPE_PRESET_GROUPS.find(entry => entry.id === id)?.shapes ?? [];
const EQUATION_EXTRAS = ['bracketPair', 'bracePair', 'leftBracket', 'rightBracket', 'leftBrace', 'rightBrace'];
const NOT_SHAPES = new Set(['textRect', 'arc', ...EQUATION_EXTRAS]);

const SECTIONS: Record<ShapeSection, {label: MessageDescriptor; groups: {label: MessageDescriptor; shapes: string[]}[]}> = {
  shapes: {
    label: message('Shapes'),
    groups: [
      {label: message('Rectangles'), shapes: group('rectangles')},
      {label: message('Basic shapes'), shapes: group('basic').filter(shape => !NOT_SHAPES.has(shape) && shape !== 'rect')},
      {label: message('Flowchart'), shapes: group('flowchart')},
    ],
  },
  arrows: {label: message('Arrows'), groups: [{label: message('Arrows'), shapes: group('arrows')}]},
  callouts: {
    label: message('Callouts'),
    groups: [
      {label: message('Stars & ribbons'), shapes: group('stars')},
      {label: message('Callouts'), shapes: group('callouts')},
    ],
  },
  equation: {label: message('Equation'), groups: [{label: message('Equation'), shapes: [...group('math'), ...EQUATION_EXTRAS]}]},
};

const SECTION_ORDER: ShapeSection[] = ['shapes', 'arrows', 'callouts', 'equation'];

const TILE = 34;
const COLUMNS = 8;
const GAP = 2;
const WIDTH = COLUMNS * TILE + (COLUMNS - 1) * GAP;
const DRAG_START = 5;

function ghostOf(tile: HTMLElement) {
  const ghost = document.createElement('div');
  ghost.setAttribute('aria-hidden', 'true');
  ghost.dataset.shapeGhost = '';
  ghost.className = 'pointer-events-none fixed left-0 top-0 z-[1000] flex h-56 w-56 items-center justify-center rounded-2xl border border-divider bg-paper/90 text-primary shadow-xl';
  const svg = tile.querySelector('svg')?.cloneNode(true) as SVGElement | undefined;
  if (svg) {
    svg.setAttribute('width', '36');
    svg.setAttribute('height', '36');
    ghost.appendChild(svg);
  }
  document.body.appendChild(ghost);
  return ghost;
}

interface Drag {
  shape: string;
  x: number;
  y: number;
  ghost: HTMLElement | null;
  surface: HTMLElement | null;
}

export function ShapePicker({onPick, onDrop, initial = 'shapes', sections = SECTION_ORDER}: {
  onPick: (shape: string) => void;
  onDrop?: (shape: string, at: {x: number; y: number}) => void;
  initial?: ShapeSection;
  sections?: ShapeSection[];
}) {
  const engine = useEngine();
  const {trans} = useTrans();
  const [section, setSection] = useState<ShapeSection>(initial);
  const [recent] = useState(readRecentShapes);
  const drag = useRef<Drag | null>(null);
  const root = useRef<HTMLDivElement>(null);

  const finish = (event: ReactPointerEvent<HTMLButtonElement>, dropped: boolean) => {
    const current = drag.current;
    drag.current = null;
    if (!current) return;
    current.ghost?.remove();
    if (current.surface) current.surface.style.opacity = '';
    if (!current.ghost) {
      if (dropped) {
        rememberShape(current.shape);
        onPick(current.shape);
      }
      return;
    }
    const frame = engine.frame();
    const box = frame?.getBoundingClientRect();
    if (!dropped || !box || event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) return;
    rememberShape(current.shape);
    onDrop?.(current.shape, {x: Math.round(event.clientX - box.left), y: Math.round(event.clientY - box.top)});
  };

  const tile = (shape: string, key: string) => {
    const label = trans(SHAPE_LABELS[shape] ?? message('Shape'));
    return (
      <Tooltip key={key} label={label} placement="bottom">
        <button
          type="button"
          role="menuitem"
          aria-label={label}
          data-value={shape}
          className="docs-press flex flex-shrink-0 touch-none items-center justify-center rounded-lg text-main outline-none hover:bg-hover focus-visible:bg-hover active:bg-selected"
          style={{width: TILE, height: TILE}}
          onPointerDown={event => {
            if (event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = {shape, x: event.clientX, y: event.clientY, ghost: null, surface: null};
          }}
          onPointerMove={event => {
            const current = drag.current;
            if (!current || !onDrop) return;
            if (!current.ghost) {
              if (Math.hypot(event.clientX - current.x, event.clientY - current.y) < DRAG_START) return;
              current.ghost = ghostOf(event.currentTarget);
              current.surface = root.current?.closest<HTMLElement>('[role="menu"]') ?? null;
              if (current.surface) current.surface.style.opacity = '0';
            }
            current.ghost.style.transform = `translate(${event.clientX - 28}px, ${event.clientY - 28}px)`;
          }}
          onPointerUp={event => finish(event, true)}
          onPointerCancel={event => finish(event, false)}
          onKeyDown={event => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            rememberShape(shape);
            onPick(shape);
          }}
        >
          <ShapePreview type={shape} />
        </button>
      </Tooltip>
    );
  };

  const groups = SECTIONS[section].groups;
  const usable = new Set(groups.flatMap(entry => entry.shapes));
  const recentShown = section === 'shapes' ? recent.filter(shape => usable.has(shape)) : [];

  return (
    <div ref={root} className="flex flex-col" data-shape-picker={section} style={{width: WIDTH + 16}}>
      {sections.length > 1 && (
        <div className="px-6 pb-4 pt-6">
          <PillTabs
            size="sm"
            fullWidth
            aria-label={trans(message('Shape'))}
            value={section}
            onChange={setSection}
            items={sections.map(key => ({key, label: <Trans {...SECTIONS[key].label} />}))}
          />
        </div>
      )}
      <div className="flex flex-col pb-6">
        {!!recentShown.length && <Group label={<Trans message="Recently used" />}>{recentShown.map(shape => tile(shape, `recent-${shape}`))}</Group>}
        {groups.map(entry => (
          <Group key={entry.label.message} label={groups.length > 1 || recentShown.length ? <Trans {...entry.label} /> : null}>
            {entry.shapes.map(shape => tile(shape, shape))}
          </Group>
        ))}
      </div>
    </div>
  );
}

function Group({label, children}: {label: ReactNode; children: ReactNode}) {
  return (
    <section className={clsx('px-8', label ? 'pt-6' : 'pt-4')}>
      {label && <div className="px-2 pb-4 text-xs font-medium text-muted">{label}</div>}
      <div className="grid" style={{gridTemplateColumns: `repeat(${COLUMNS}, ${TILE}px)`, gap: GAP}}>
        {children}
      </div>
    </section>
  );
}
