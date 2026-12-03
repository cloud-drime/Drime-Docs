import {ReactNode, useEffect, useRef, useState} from 'react';
import clsx from 'clsx';
import {message, type MessageDescriptor, Trans, useTrans} from '../../../i18n';
import {DialogTrigger, Tooltip} from '../../../ui';
import {ChevronDownIcon, HighlighterIcon, TextColorIcon} from '@drime-docs/icons';
import {OfficePopoverSurface} from '../../../shell/toolbar/office-popover-surface';
import {TOOL_CARET, TOOL_CONTROL} from '../../../shell/toolbar/toolbar-kit';
import {ColorPicker} from '../../../shell/color/color-picker';
import {ColorBar} from '../../../shell/color/color-swatch';
import {useEngine, useEngineCall, useEngineValue} from '../../../engine/engine-context';
import {useEditorMode} from '../../../commands/command-context';
import {highlightLocked, textLocked, useHomeState} from './home-state';

interface WireColor {
  R?: number;
  G?: number;
  B?: number;
  Auto?: boolean;
}

export type ColorSpec = 'auto' | string | {color: string; effectId: number; effectValue: number};

function toHex(c: WireColor) {
  const part = (v?: number) => (v ?? 0).toString(16).padStart(2, '0');
  return `${part(c.R)}${part(c.G)}${part(c.B)}`.toUpperCase();
}

export const specFromHex = (hex: string) => hex.replace('#', '').toUpperCase();

function ColorSplit({
  label,
  command,
  disabled,
  pressed,
  glyph,
  onApply,
  children,
}: {
  label: MessageDescriptor;
  command: string;
  disabled: boolean;
  pressed?: boolean;
  glyph: ReactNode;
  onApply: () => void;
  children: (close: () => void) => ReactNode;
}) {
  const {trans} = useTrans();
  const engine = useEngine();
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLDivElement>(null);
  const close = () => {
    setOpen(false);
    engine.focus();
  };
  return (
    <div ref={anchor} className="flex items-center">
      <Tooltip label={<Trans {...label} />} placement="bottom" isDisabled={open}>
        <button
          type="button"
          aria-label={trans(label)}
          aria-pressed={pressed}
          data-command={command}
          disabled={disabled}
          className={clsx(TOOL_CONTROL, 'min-w-32 flex-col gap-[2px]', pressed ? 'bg-selected' : 'hover:bg-hover')}
          onMouseDown={event => event.preventDefault()}
          onClick={() => {
            onApply();
            engine.focus();
          }}
        >
          {glyph}
        </button>
      </Tooltip>
      <DialogTrigger
        type="popover"
        placement="bottom-start"
        offset={6}
        isOpen={open}
        onOpenChange={setOpen}
        onClose={() => engine.focus()}
        triggerRef={anchor}
        moveFocusToDialog={false}
        returnFocusToTrigger={false}
      >
        <Tooltip label={<Trans {...label} />} placement="bottom" isDisabled={open}>
          <button
            type="button"
            aria-label={trans(message(':name options', {values: {name: trans(label)}}))}
            aria-haspopup="dialog"
            aria-expanded={open}
            data-command={`${command}-menu`}
            disabled={disabled}
            className={clsx(TOOL_CONTROL, TOOL_CARET, open ? 'bg-hover' : 'hover:bg-hover')}
          >
            <ChevronDownIcon size="xs" className={clsx('text-muted transition-transform', open && 'rotate-180')} />
          </button>
        </Tooltip>
        <OfficePopoverSurface>{children(close)}</OfficePopoverSurface>
      </DialogTrigger>
    </div>
  );
}

export function FontColorControl() {
  const engine = useEngine();
  const locked = useHomeState(textLocked);
  const editorMode = useEditorMode();
  const disabled = locked || editorMode === 'view';
  const [current, setCurrent] = useState('000000');
  const selection = useEngineValue('asc_onTextColor', args => (args[0] as WireColor | undefined) ?? null, null);
  const auto = !!selection?.Auto;
  const shown = selection && !auto ? toHex(selection) : null;

  const apply = (spec: ColorSpec) => {
    if (typeof spec === 'string' && spec !== 'auto') setCurrent(spec);
    void engine.client.host('homeSetTextColor', spec);
  };

  return (
    <ColorSplit
      label={message('Font color')}
      command="home.font-color"
      disabled={disabled}
      onApply={() => apply(current)}
      glyph={
        <>
          <TextColorIcon size="xs" />
          <ColorBar color={`#${current}`} />
        </>
      }
    >
      {close => (
        <ColorPicker
          value={shown}
          title={<Trans message="Font color" />}
          empty={[{kind: 'auto', label: <Trans message="Automatic" />, active: auto, onPick: () => apply('auto')}]}
          onChange={hex => apply(specFromHex(hex))}
          onDone={close}
        />
      )}
    </ColorSplit>
  );
}

export function HighlightControl() {
  const engine = useEngine();
  const call = useEngineCall();
  const locked = useHomeState(highlightLocked);
  const editorMode = useEditorMode();
  const disabled = locked || editorMode === 'view';
  const pressed = useEngineValue('asc_onMarkerFormatChanged', args => !!args[0], false);
  const [current, setCurrent] = useState('FFFF00');

  const highlight = (color: string) => {
    setCurrent(color);
    void engine.client.host<{marker?: boolean}>('homeHighlight', color).then(result => {
      if (result?.marker) engine.store.set('asc_onMarkerFormatChanged', true);
    });
  };

  return (
    <ColorSplit
      label={message('Highlight color')}
      command="home.highlight"
      disabled={disabled}
      pressed={pressed}
      onApply={() => {
        if (pressed) {
          void call('SetMarkerFormat', false);
          engine.store.set('asc_onMarkerFormatChanged', false);
        } else {
          highlight(current);
        }
      }}
      glyph={
        <>
          <HighlighterIcon size="xs" />
          <ColorBar color={current === 'none' ? null : `#${current}`} />
        </>
      }
    >
      {close => <HighlightPalette onPick={highlight} onDone={close} />}
    </ColorSplit>
  );
}

function HighlightPalette({onPick, onDone}: {onPick: (color: string) => void; onDone: () => void}) {
  const engine = useEngine();
  const named = useHomeState(state => state.highlight);
  const [shown, setShown] = useState<string | null>(named);

  useEffect(() => {
    void engine.client.host<string | null>('homeHighlightState').then(setShown, () => {});
  }, [engine]);

  return (
    <ColorPicker
      value={shown && shown !== 'none' ? `#${shown}` : null}
      title={<Trans message="Highlight color" />}
      empty={[{kind: 'none', label: <Trans message="No highlighting" />, active: shown === 'none', onPick: () => onPick('none')}]}
      onChange={hex => onPick(specFromHex(hex))}
      onDone={onDone}
    />
  );
}
