import {ReactNode, useEffect, useMemo, useState} from 'react';
import {message, MessageDescriptor, Trans, useTrans} from '../i18n';
import {useEngine} from '../engine/engine-context';
import {SHAPE_PRESET_GROUPS, TILE_GLYPHS} from './shape-groups';
import {SHAPE_LABELS} from './shape-labels.generated';
import {SHAPE_PREVIEWS} from './shape-previews.generated';
import {GalleryTile} from './parts';
import {readRecentShapes, RECENT_SHAPES_MAX, rememberShape} from './recent-shapes';

const SHAPE_GROUP_LABELS: Record<string, MessageDescriptor> = {
  basic: message('Basic shapes'),
  lines: message('Lines'),
  arrows: message('Arrows'),
  callouts: message('Callouts'),
  rectangles: message('Rectangles'),
  stars: message('Stars & ribbons'),
  flowchart: message('Flowchart'),
  math: message('Math'),
  buttons: message('Buttons'),
};

const SHAPE_GROUPS = SHAPE_PRESET_GROUPS.map(group => ({...group, label: SHAPE_GROUP_LABELS[group.id]}));

const SHAPE_TILE = 34;
const SHAPES_PER_ROW = 8;
const SHAPE_GAP = 2;

export function ShapePreview({type}: {type: string}) {
  const path = TILE_GLYPHS[type] ?? SHAPE_PREVIEWS[type];
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="miter" aria-hidden="true" focusable="false">
      {path && <path d={path} />}
    </svg>
  );
}

function ShapeGroup({label, children}: {label: ReactNode; children: ReactNode}) {
  return (
    <section>
      <div className="sticky top-0 z-10 bg-paper px-5 pb-4 pt-8 text-xs text-muted">{label}</div>
      <div className="grid px-1" style={{gridTemplateColumns: `repeat(${SHAPES_PER_ROW}, ${SHAPE_TILE}px)`, gap: SHAPE_GAP}}>
        {children}
      </div>
    </section>
  );
}

export function ShapesGallery({onPick, hideTextRect, hideLines}: {onPick: (type: string) => void; hideTextRect?: boolean; hideLines?: boolean}) {
  const {trans} = useTrans();
  const [recent] = useState(readRecentShapes);
  const groups = useMemo(
    () =>
      SHAPE_GROUPS.filter(group => !(hideLines && group.id === 'lines')).map(group => ({
        ...group,
        shapes: hideTextRect ? group.shapes.filter(shape => shape !== 'textRect') : group.shapes,
      })),
    [hideLines, hideTextRect],
  );
  const usable = new Set(groups.flatMap(group => group.shapes));
  const recentShown = recent.filter(shape => usable.has(shape)).slice(0, RECENT_SHAPES_MAX);
  const tile = (shape: string, key: string) => (
    <GalleryTile
      key={key}
      label={trans(SHAPE_LABELS[shape] ?? message('Shape'))}
      dataValue={shape}
      size={SHAPE_TILE}
      onClick={() => {
        rememberShape(shape);
        onPick(shape);
      }}
    >
      <ShapePreview type={shape} />
    </GalleryTile>
  );
  return (
    <div className="pb-4" style={{width: SHAPES_PER_ROW * SHAPE_TILE + (SHAPES_PER_ROW - 1) * SHAPE_GAP + 2}} data-media-gallery="shapes">
      {!!recentShown.length && <ShapeGroup label={<Trans message="Recently used" />}>{recentShown.map(shape => tile(shape, `recent-${shape}`))}</ShapeGroup>}
      {groups.map(group => (
        <ShapeGroup key={group.id} label={<Trans {...group.label} />}>
          {group.shapes.map(shape => tile(shape, shape))}
        </ShapeGroup>
      ))}
    </div>
  );
}

export function TextArtGallery({onPick, size = 48}: {onPick: (index: number) => void; size?: number}) {
  const engine = useEngine();
  const {trans} = useTrans();
  const [previews, setPreviews] = useState<string[] | null>(null);
  useEffect(() => {
    void engine.client.host<string[]>('mediaTextArtPreviews').then(setPreviews);
  }, [engine]);
  if (!previews) return <div className="h-[120px] w-[248px]" />;
  return (
    <div className="flex w-[248px] flex-wrap gap-2 p-5" data-media-gallery="textart">
      {previews.map((image, index) => (
        <GalleryTile key={index} label={trans(message('Text art style :n', {values: {n: index + 1}}))} size={size} dataValue={index} onClick={() => onPick(index)}>
          <img src={image} alt="" className="h-full w-full object-contain" draggable={false} />
        </GalleryTile>
      ))}
    </div>
  );
}

export function TextArtTransformGallery({onPick}: {onPick: (type: string) => void}) {
  const engine = useEngine();
  const {trans} = useTrans();
  const [forms, setForms] = useState<{type: string; image: string}[] | null>(null);
  useEffect(() => {
    void engine.client.host<{type: string; image: string}[]>('mediaTextArtForms').then(setForms);
  }, [engine]);
  if (!forms) return <div className="h-[120px] w-[260px]" />;
  return (
    <div className="flex w-[264px] flex-wrap gap-2 p-5">
      {forms.map(form => (
        <GalleryTile key={form.type} label={trans(message('Transform'))} size={40} dataValue={form.type} onClick={() => onPick(form.type)}>
          <img src={form.image} alt="" className="h-full w-full object-contain" draggable={false} />
        </GalleryTile>
      ))}
    </div>
  );
}
