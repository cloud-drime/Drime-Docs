import {ReactNode, useRef, useState} from 'react';
import clsx from 'clsx';
import {message, type MessageDescriptor, Trans, useTrans} from '../../../i18n';
import {DialogTrigger, Tooltip} from '../../../ui';
import {BoldIcon, CloseIcon, HighlighterIcon, ItalicIcon, StrikethroughIcon, TextColorIcon, UnderlineIcon} from '@drime-docs/icons';
import {ChromeIconButton} from '../../../shell/chrome-icon-button';
import {OfficePopoverSurface} from '../../../shell/toolbar/office-popover-surface';
import {ColorPicker} from '../../../shell/color/color-picker';
import {ColorBar} from '../../../shell/color/color-swatch';

export interface TextFormat {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikeout?: boolean;
  color?: string;
  highlight?: string;
}

type Flag = 'bold' | 'italic' | 'underline' | 'strikeout';

const FLAGS: {key: Flag; label: MessageDescriptor; icon: ReactNode}[] = [
  {key: 'bold', label: message('Bold'), icon: <BoldIcon size="sm" />},
  {key: 'italic', label: message('Italic'), icon: <ItalicIcon size="sm" />},
  {key: 'underline', label: message('Underline'), icon: <UnderlineIcon size="sm" />},
  {key: 'strikeout', label: message('Strikethrough'), icon: <StrikethroughIcon size="sm" />},
];

export const hasTextFormat = (format: TextFormat) => Object.values(format).some(value => value !== undefined);

const toCss = (hex?: string) => (hex && hex !== 'none' ? `#${hex}` : null);
const fromCss = (hex: string) => hex.replace('#', '').toUpperCase();

function ColorChoice({
  label,
  glyph,
  value,
  none,
  onChange,
}: {
  label: MessageDescriptor;
  glyph: ReactNode;
  value?: string;
  none?: MessageDescriptor;
  onChange: (value: string | undefined) => void;
}) {
  const {trans} = useTrans();
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  return (
    <DialogTrigger type="popover" placement="bottom-start" offset={6} isOpen={open} onOpenChange={setOpen} triggerRef={anchor} moveFocusToDialog={false}>
      <Tooltip ref={anchor} label={<Trans {...label} />} placement="bottom" isDisabled={open}>
        <button
          type="button"
          aria-label={trans(label)}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-pressed={value !== undefined}
          className={clsx(
            'docs-press inline-flex h-30 min-w-30 flex-shrink-0 flex-col items-center justify-center gap-[2px] rounded-xl px-6 text-main outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
            open || value !== undefined ? 'bg-selected' : 'hover:bg-hover',
          )}
        >
          {glyph}
          <ColorBar color={value === 'none' ? null : toCss(value)} width={14} />
        </button>
      </Tooltip>
      <OfficePopoverSurface>
        <ColorPicker
          value={toCss(value)}
          title={<Trans {...label} />}
          empty={none ? [{kind: 'none', label: <Trans {...none} />, active: value === 'none', onPick: () => onChange('none')}] : undefined}
          onChange={hex => onChange(fromCss(hex))}
          onDone={() => setOpen(false)}
        />
      </OfficePopoverSurface>
    </DialogTrigger>
  );
}

export function FormatBar({value, onChange}: {value: TextFormat; onChange: (next: TextFormat) => void}) {
  const {trans} = useTrans();
  const set = (patch: TextFormat) => onChange({...value, ...patch});
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={trans(message('Formatting'))}>
      {FLAGS.map(flag => (
        <ChromeIconButton
          key={flag.key}
          size="xs"
          label={<Trans {...flag.label} />}
          ariaLabel={trans(flag.label)}
          active={!!value[flag.key]}
          onClick={() => set({[flag.key]: value[flag.key] ? undefined : true})}
        >
          {flag.icon}
        </ChromeIconButton>
      ))}
      <ColorChoice label={message('Text color')} glyph={<TextColorIcon size="xs" />} value={value.color} onChange={color => set({color})} />
      <ColorChoice
        label={message('Highlight color')}
        glyph={<HighlighterIcon size="xs" />}
        value={value.highlight}
        none={message('No highlighting')}
        onChange={highlight => set({highlight})}
      />
      {hasTextFormat(value) && (
        <ChromeIconButton size="xs" label={<Trans message="Clear formatting" />} ariaLabel={trans(message('Clear formatting'))} className="ml-auto" onClick={() => onChange({})}>
          <CloseIcon size="xs" />
        </ChromeIconButton>
      )}
    </div>
  );
}
