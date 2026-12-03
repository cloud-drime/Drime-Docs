import {KeyboardEvent, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {message, useTrans} from '../i18n';
import {TextField} from '../ui';

export interface ChartBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface ChartTitleFrame {
  titleSelected: boolean;
  title?: string;
  titleRect?: ChartBox;
  chartRect?: ChartBox;
}

const INSET = 12;
const FIELD_HEIGHT = 42;

export interface ChartTitleFieldProps {
  frame: ChartTitleFrame | null;
  area: () => DOMRect | null | undefined;
  onCommit: (text: string) => void;
  onCancel: () => void;
}

export function ChartTitleField({frame, area, onCommit, onCancel}: ChartTitleFieldProps) {
  const {trans} = useTrans();
  const input = useRef<HTMLInputElement>(null);
  const done = useRef(false);
  const [draft, setDraft] = useState(frame?.title ?? '');
  const [place, setPlace] = useState<{left: number; top: number; width: number; font: number} | null>(null);
  const active = !!frame?.titleSelected && !!frame.titleRect && !!frame.chartRect;
  const key = active ? `${frame?.title}` : '';

  useEffect(() => {
    done.current = false;
    setDraft(frame?.title ?? '');
  }, [key, frame?.title]);

  useLayoutEffect(() => {
    const bounds = area();
    if (!active || !bounds || !frame?.titleRect || !frame.chartRect) {
      setPlace(null);
      return;
    }
    const title = frame.titleRect;
    const chart = frame.chartRect;
    const centre = bounds.top + (title.top + title.bottom) / 2;
    const top = centre - FIELD_HEIGHT / 2;
    if (top < bounds.top || top + FIELD_HEIGHT > bounds.bottom) {
      setPlace(null);
      return;
    }
    setPlace({
      left: bounds.left + chart.left + INSET,
      top,
      width: Math.max(120, chart.right - chart.left - INSET * 2),
      font: Math.round(Math.min(26, Math.max(13, (title.bottom - title.top) * 0.62))),
    });
  }, [active, frame, area]);

  useEffect(() => {
    if (!place) return;
    const field = input.current;
    if (field && document.activeElement !== field) {
      field.focus({preventScroll: true});
      const end = field.value.length;
      field.setSelectionRange(end, end);
    }
  }, [place !== null]);

  if (!place) return null;

  const commit = () => {
    if (done.current) return;
    done.current = true;
    const text = draft.trim();
    if (text && text !== (frame?.title ?? '')) onCommit(text);
    else onCancel();
  };

  return createPortal(
    <div className="fixed z-[14]" style={{left: place.left, top: place.top, width: place.width}} data-chart-title-field="">
      <TextField
        inputRef={input}
        aria-label={trans(message('Chart title'))}
        value={draft}
        inputClassName="text-center !bg-paper"
        className="[&_input]:shadow-[inset_0_0_0_1.5px_rgb(var(--docs-fg-base)/0.18)]"
        style={{fontSize: place.font}}
        onChange={event => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
          event.stopPropagation();
          if (event.key === 'Enter') {
            event.preventDefault();
            commit();
          } else if (event.key === 'Escape') {
            event.preventDefault();
            done.current = true;
            onCancel();
          }
        }}
      />
    </div>,
    document.body,
  );
}
