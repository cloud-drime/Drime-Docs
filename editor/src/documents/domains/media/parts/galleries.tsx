import {useEffect, useState} from 'react';
import {useTrans} from '../../../../i18n';
import {useEngine, useEngineValue} from '../../../../engine/engine-context';
import {ChartPicker} from '../../../../charts';
import {SMART_ART_GROUPS} from '../labels.generated';
import {GalleryTile} from '../../../../media/parts';

export function ChartsGallery({onPick}: {onPick: (type: number) => void}) {
  return (
    <div data-media-gallery="charts">
      <ChartPicker onPick={onPick} />
    </div>
  );
}

export function SmartArtGallery({section, onPick}: {section: string; onPick: (type: number) => void}) {
  const engine = useEngine();
  const {trans} = useTrans();
  const group = SMART_ART_GROUPS.find(entry => entry.section === section);
  const [types, setTypes] = useState<Record<string, number> | null>(null);
  const [previews, setPreviews] = useState<Record<number, string>>({});
  const update = useEngineValue('docs:media:smart-art', args => args[0] as {section: number; items: {type: number; image: string}[]} | undefined, undefined);

  useEffect(() => {
    let cancelled = false;
    void engine.client.host<Record<string, number>>('constant', 'Asc.c_oAscSmartArtTypes').then(all => {
      if (!cancelled) setTypes(all);
    });
    void engine.client.host<Record<string, number>>('constant', 'Asc.c_oAscSmartArtSectionNames').then(sections => {
      if (!cancelled && sections) void engine.client.host('mediaSmartArtPreviews', sections[section]);
    });
    return () => {
      cancelled = true;
    };
  }, [engine, section]);

  useEffect(() => {
    if (!update?.items?.length) return;
    setPreviews(current => {
      const next = {...current};
      update.items.forEach(item => {
        next[item.type] = item.image;
      });
      return next;
    });
  }, [update]);

  if (!group || !types) return <div className="h-[120px] w-[248px]" />;
  return (
    <div className="flex w-[280px] flex-wrap gap-2 p-5" data-media-gallery={`smartart-${section}`}>
      {group.items.map(item => {
        const type = types[item.key];
        const image = previews[type];
        return (
          <GalleryTile key={item.key} label={item.label ? trans(item.label) : item.key} size={62} dataValue={type} onClick={() => onPick(type)}>
            {image ? <img src={image} alt="" className="h-full w-full object-contain" draggable={false} /> : <span className="h-40 w-40 rounded-lg border border-divider" />}
          </GalleryTile>
        );
      })}
    </div>
  );
}
