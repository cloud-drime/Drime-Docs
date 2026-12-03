import {useMemo} from 'react';
import clsx from 'clsx';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import {useTrans} from '../../../../i18n';
import {equationLatex, equationsOfGroup} from '../lib/equations';
import {GalleryTile} from '../../../../media/parts';

function Latex({source}: {source: string}) {
  const html = useMemo(() => katex.renderToString(source, {throwOnError: false, displayMode: false, strict: 'ignore'}), [source]);
  return <span className="pointer-events-none text-[13px] leading-none" dangerouslySetInnerHTML={{__html: html}} />;
}

export function EquationGroupGallery({main, onPick}: {main: number; onPick: (id: number) => void}) {
  const {trans} = useTrans();
  const items = equationsOfGroup(main);
  const compact = main === 0x00;
  return (
    <div className={clsx('flex flex-wrap gap-2 p-5', compact ? 'w-[300px]' : 'w-[336px]')} data-media-gallery={`equation-${main}`}>
      {items.map(item => (
        <GalleryTile key={item.id} label={item.label ? trans(item.label) : item.name} size={compact ? 32 : 64} dataValue={item.id} onClick={() => onPick(item.id)}>
          <Latex source={equationLatex(item.name)} />
        </GalleryTile>
      ))}
    </div>
  );
}
