import {createPortal} from 'react-dom';
import {Trans} from '../../../i18n';
import {useEngine, useEngineValue} from '../../../engine/engine-context';

interface ResizeTipState {
  column: boolean;
  x: number;
  y: number;
  px: number;
  size: number;
}

const GAP = 8;

export function ResizeTip() {
  const engine = useEngine();
  const tip = useEngineValue('cell:resize-tip', args => (args[0] as ResizeTipState | null) ?? null, null);
  if (!tip) return null;
  const frame = engine.frame()?.getBoundingClientRect();
  if (!frame) return null;
  const size = tip.size.toLocaleString(undefined, {maximumFractionDigits: 2});
  const style = tip.column
    ? {left: frame.left + tip.x + GAP, top: frame.top + Math.max(0, tip.y) + 2}
    : {left: frame.left + Math.max(0, tip.x) + 2, top: frame.top + tip.y + GAP};
  return createPortal(
    <div
      role="status"
      data-sheets-resize-tip
      className="docs-tooltip pointer-events-none fixed z-tooltip whitespace-nowrap rounded-[10px] px-10 py-5 text-xs font-medium leading-[18px] shadow-lg"
      style={style}
    >
      {tip.column ? (
        <Trans message=":px pixels (:size characters)" values={{px: tip.px, size}} />
      ) : (
        <Trans message=":px pixels (:size points)" values={{px: tip.px, size}} />
      )}
    </div>,
    document.body,
  );
}
