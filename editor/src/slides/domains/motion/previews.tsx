import {type CSSProperties, memo} from 'react';
import clsx from 'clsx';
import {type EffectDef, pathOf} from './catalogue';
import './motion.css';

export const EffectPreview = memo(function EffectPreview({effect, playing, className}: {effect: EffectDef; playing: boolean; className?: string}) {
  return (
    <span className={clsx('mfx mfx-stage', `mfx-look-${effect.look}`, playing && 'mfx-play', className)} data-group={effect.group} aria-hidden>
      {effect.group === 'path' ? (
        <span className="mfx-path" style={{'--mfx-path': `path('${pathOf(effect)}')`} as CSSProperties}>
          <svg viewBox="0 0 40 28" width="40" height="28">
            <path d={pathOf(effect)} />
          </svg>
          <span className="mfx-dot" />
        </span>
      ) : (
        <span className="mfx-obj" />
      )}
    </span>
  );
});

export function TransitionPreview({
  look,
  from,
  to,
  direction,
  playing,
  className,
}: {
  look: string;
  from?: string;
  to?: string;
  direction?: number;
  playing: boolean;
  className?: string;
}) {
  const radians = ((direction ?? 0) * Math.PI) / 180;
  const style = {
    '--mx': Math.round(Math.cos(radians) * 100) / 100,
    '--my': Math.round(Math.sin(radians) * 100) / 100,
    ...(from ? {'--mtr-from': `url(${from})`} : null),
    ...(to ? {'--mtr-to': `url(${to})`} : null),
  } as CSSProperties;
  return (
    <span className={clsx('mtr-stage block', `mtr-look-${look}`, playing && 'mtr-play', className)} style={style} aria-hidden>
      <span className="mtr-a" />
      <span className="mtr-b" />
    </span>
  );
}
