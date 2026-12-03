import clsx from 'clsx';
import {CopyFormatIcon, FillColorIcon, TextColorIcon} from '@drime-docs/icons';
import {message, type MessageDescriptor, Trans, useTrans} from '../../../i18n';
import {Tooltip} from '../../../ui';
import {useEngine, useEngineValue} from '../../../engine/engine-context';
import {FontNameField, FontSizeField} from '../../../shell/fonts/font-fields';
import {TOOL_CONTROL, TOOL_ICON, ToolDropdown} from '../../../shell/toolbar/toolbar-kit';
import {ColorBar} from '../../../shell/color/color-swatch';
import {ColorPicker} from '../lazy-color-picker';
import {useCanFormatText, useCellFormat} from './state';

export function FontControl() {
  const engine = useEngine();
  const name = useCellFormat(format => format.fontName, '');
  return (
    <FontNameField
      name={name}
      disabled={!useCanFormatText()}
      onPick={(font, style) => {
        void engine.client.host('cellFontName', font);
        if (style?.bold !== undefined) void engine.client.call('asc_setCellBold', style.bold);
        if (style?.italic !== undefined) void engine.client.call('asc_setCellItalic', style.italic);
      }}
    />
  );
}

export function FontSizeControl() {
  const engine = useEngine();
  const size = useCellFormat(format => format.fontSize, null);
  return (
    <FontSizeField
      size={size}
      disabled={!useCanFormatText()}
      onSize={value => void engine.client.host('cellFontSize', value)}
      onStep={direction => void engine.client.call(direction > 0 ? 'asc_increaseFontSize' : 'asc_decreaseFontSize')}
    />
  );
}

function SheetColorTool({
  label,
  name,
  glyph,
  value,
  empty,
  onPick,
}: {
  label: MessageDescriptor;
  name: string;
  glyph: JSX.Element;
  value: string | null;
  empty: {kind: 'auto' | 'none'; label: MessageDescriptor};
  onPick: (hex: string | null) => void;
}) {
  return (
    <ToolDropdown
      label={<Trans {...label} />}
      name={name}
      disabled={!useCanFormatText()}
      triggerClassName="flex-col !gap-[2px]"
      caret={false}
      trigger={
        <>
          {glyph}
          <ColorBar color={value} />
        </>
      }
    >
      {close => (
        <ColorPicker
          value={value}
          empty={[{kind: empty.kind, label: <Trans {...empty.label} />, active: value === null, onPick: () => onPick(null)}]}
          onChange={onPick}
          onDone={close}
        />
      )}
    </ToolDropdown>
  );
}

export function TextColorControl() {
  const engine = useEngine();
  const color = useCellFormat(format => format.fontColor, null);
  return (
    <SheetColorTool
      label={message('Text color')}
      name="text-color"
      glyph={<TextColorIcon size="sm" />}
      value={color}
      empty={{kind: 'auto', label: message('Automatic')}}
      onPick={hex => void engine.client.host('cellTextColor', hex)}
    />
  );
}

export function FillColorControl() {
  const engine = useEngine();
  const color = useCellFormat(format => format.fill, null);
  return (
    <SheetColorTool
      label={message('Fill color')}
      name="fill-color"
      glyph={<FillColorIcon size="sm" />}
      value={color}
      empty={{kind: 'none', label: message('No fill')}}
      onPick={hex => void engine.client.host('cellFillColor', hex)}
    />
  );
}

const PAINTER_ONCE = 1;
const PAINTER_STICKY = 2;

export function PaintFormatControl() {
  const engine = useEngine();
  const {trans} = useTrans();
  const mode = useEngineValue('cell:painter', args => (args[0] as number) ?? 0, 0);
  const enabled = useCanFormatText();
  const label = message('Paint format');
  return (
    <Tooltip placement="bottom" label={<Trans {...label} />}>
      <button
        type="button"
        aria-label={trans(label)}
        aria-pressed={mode !== 0}
        disabled={!enabled}
        data-command="home.paint-format"
        className={clsx(TOOL_CONTROL, TOOL_ICON, mode !== 0 ? 'bg-selected' : 'hover:bg-hover')}
        onMouseDown={event => event.preventDefault()}
        onClick={() => {
          void engine.client.host('cellPainter', mode !== 0 ? 0 : PAINTER_ONCE);
          engine.focus();
        }}
        onDoubleClick={() => {
          void engine.client.host('cellPainter', PAINTER_STICKY);
          engine.focus();
        }}
      >
        <CopyFormatIcon size="sm" />
      </button>
    </Tooltip>
  );
}
