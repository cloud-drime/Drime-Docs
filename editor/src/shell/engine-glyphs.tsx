import {useEffect, useRef} from 'react';
import {ChevronDownIcon, CloseIcon, CommentMarkerIcon, HideIcon, MagicWandIcon, type IconComponent} from '@drime-docs/icons';
import {useEngine} from '../engine/engine-context';

const GLYPHS: Record<string, IconComponent> = {
  comment: CommentMarkerIcon,
  hidden: HideIcon,
  animation: MagicWandIcon,
  close: CloseIcon,
  chevron: ChevronDownIcon,
};

export function EngineGlyphs({ready}: {ready: boolean}) {
  const engine = useEngine();
  const holder = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = holder.current;
    if (!ready || !element) return;
    const markup = Object.fromEntries(Object.keys(GLYPHS).map(name => [name, element.querySelector(`[data-glyph="${name}"]`)?.innerHTML ?? '']));
    void engine.client.host('glyphs', markup).catch(() => {});
  }, [engine, ready]);

  return (
    <div ref={holder} hidden aria-hidden>
      {Object.entries(GLYPHS).map(([name, Glyph]) => (
        <span key={name} data-glyph={name}>
          <Glyph size={24} />
        </span>
      ))}
    </div>
  );
}
