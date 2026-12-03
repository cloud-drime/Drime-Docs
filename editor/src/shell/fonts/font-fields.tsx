import {useEffect, useRef, useState} from 'react';
import clsx from 'clsx';
import {MinusIcon, PlusIcon} from '@drime-docs/icons';
import {message, Trans, useLocale, useTrans} from '../../i18n';
import {ConfirmationDialog, type ConfirmationDialogProps, DialogTrigger, Tooltip, useShake} from '../../ui';
import {useEngine} from '../../engine/engine-context';
import {OptionRow} from '../menus/option-row';
import {TOOL_CONTROL, ToolDropdown} from '../toolbar/toolbar-kit';
import {OfficePopoverSurface} from '../toolbar/office-popover-surface';
import {openEngineDialog} from '../engine-dialog';
import {FontList, pushRecentFont} from './font-list';
import {fontKey, useFontModel} from './font-catalogue';
import {firstFontFamily, MissingFontMarker, useFontSubstitute, useMetricSubstitute} from './missing-font';

export function FontNameField({
  name,
  bold,
  italic,
  disabled,
  onPick,
}: {
  name: string;
  bold?: boolean;
  italic?: boolean;
  disabled?: boolean;
  onPick: (name: string, style?: {bold?: boolean; italic?: boolean}) => void;
}) {
  const model = useFontModel();
  const engine = useEngine();
  const key = fontKey(firstFontFamily(name));
  const documentName = model.byName.has(key) ? undefined : model.byDocumentName.get(key);
  const drawnAs = useFontSubstitute(documentName ? name : '');
  const missing = !!name && model.ready && !model.byName.has(key) && !(documentName && drawnAs === documentName.face.name);
  const metric = useMetricSubstitute(missing ? name : '');

  const applyUnknown = async (typed: string, close: () => void) => {
    close();
    const confirmed = await openEngineDialog<ConfirmationDialogProps, boolean>(engine, ConfirmationDialog, {
      title: <Trans message="Font not available" />,
      body: <Trans message="This font is not available on this device. Text will use a similar system font until it is installed. Use it anyway?" />,
      confirm: <Trans message="Use font" />,
    });
    if (confirmed) onPick(typed);
  };

  return (
    <div className="relative flex items-center" data-font-field={name}>
      {missing && !disabled && <MissingFontMarker name={name} className={clsx('absolute left-[6px] top-1/2 z-[1] h-16 w-16 -translate-y-1/2', metric ? 'text-muted' : 'text-warning')} />}
      <ToolDropdown
        label={<Trans message="Font" />}
        width={316}
        disabled={disabled}
        triggerClassName={clsx('w-[116px] justify-between', missing && !disabled && '!pl-[26px]')}
        trigger={<span className="min-w-0 flex-auto truncate text-left text-sm">{firstFontFamily(name)}</span>}
      >
        {close => (
          <FontList
            value={name}
            bold={bold}
            italic={italic}
            onPick={choice => {
              pushRecentFont(choice.name);
              close();
              onPick(choice.name, choice.bold === undefined && choice.italic === undefined ? undefined : {bold: choice.bold, italic: choice.italic});
            }}
            onPickUnknown={typed => void applyUnknown(typed, close)}
          />
        )}
      </ToolDropdown>
    </div>
  );
}

const SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 36, 48, 72, 96];
const WESTERN_ZH = [5, 5.5, 6.5, 7.5, 8, 9, 10, 10.5, 11, 12, 14, 15, 16, 18, 20, 22, 24, 26, 28, 36, 42, 48, 72, 96];
const CHINESE_SIZES: [number, string][] = [
  [42, '初号'],
  [36, '小初'],
  [26, '一号'],
  [24, '小一'],
  [22, '二号'],
  [18, '小二'],
  [16, '三号'],
  [15, '小三'],
  [14, '四号'],
  [12, '小四'],
  [10.5, '五号'],
  [9, '小五'],
  [7.5, '六号'],
  [6.5, '小六'],
  [5.5, '七号'],
  [5, '八号'],
];

function clampFontSize(value: number) {
  return value > 300 ? 300 : value < 1 ? 1 : Math.floor((value + 0.4) * 2) / 2;
}

const STEP = clsx(TOOL_CONTROL, 'w-28 hover:bg-hover');
const SIZE_LIST_HEIGHT = 320;

function centerCurrentSize(list: HTMLDivElement | null) {
  const current = list?.querySelector<HTMLElement>('[aria-checked="true"]');
  if (list && current) list.scrollTop = current.offsetTop - (list.clientHeight - current.offsetHeight) / 2;
}

function useChineseSizes() {
  const lang = (useLocale() || 'en').toLowerCase();
  return lang.split(/[-_]/)[0] === 'zh' && lang !== 'zh-tw' && lang !== 'zh_tw';
}

function fontSizeChoices(chinese: boolean) {
  return chinese ? WESTERN_ZH : SIZES;
}

export function FontSizeField({
  size,
  disabled,
  onSize,
  onStep,
}: {
  size: number | null;
  disabled?: boolean;
  onSize: (size: number) => void;
  onStep: (direction: 1 | -1) => void;
}) {
  const engine = useEngine();
  const {trans} = useTrans();
  const isChinese = useChineseSizes();
  const [draft, setDraft] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const shaking = useShake(invalid);
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => setDraft(null), [size]);

  const commit = () => {
    if (draft === null) return;
    const trimmed = draft.trim();
    if (!/^\+?(\d+([.,]\d*)?|[.,]\d+)$/.test(trimmed)) {
      setDraft(null);
      setInvalid(!!trimmed);
      return;
    }
    const next = clampFontSize(parseFloat(trimmed.replace(',', '.')));
    setDraft(null);
    setInvalid(false);
    if (next !== size) onSize(next);
  };

  const shown = draft ?? (size === null ? '' : String(size));

  const pick = (value: number) => {
    setDraft(null);
    setOpen(false);
    onSize(value);
    engine.focus();
  };

  return (
    <div className="flex items-center gap-2">
      <Tooltip label={<Trans message="Decrease font size" />} placement="bottom">
        <button type="button" aria-label={trans(message('Decrease font size'))} className={STEP} disabled={disabled} onMouseDown={event => event.preventDefault()} onClick={() => onStep(-1)}>
          <MinusIcon size="xs" />
        </button>
      </Tooltip>
      <input
        ref={inputRef}
        value={shown}
        disabled={disabled}
        aria-label={trans(message('Font size'))}
        aria-expanded={open}
        aria-invalid={invalid || undefined}
        inputMode="decimal"
        className={clsx('h-34 w-[38px] rounded-lg bg-transparent text-center text-sm tabular-nums outline-none ring-inset hover:bg-hover focus:bg-hover focus:ring-2 focus:ring-primary disabled:opacity-40', invalid && 'text-danger', shaking && 'docs-shake')}
        onFocus={event => {
          event.target.select();
          setOpen(true);
        }}
        onChange={event => setDraft(event.target.value)}
        onBlur={() => {
          commit();
          setOpen(false);
        }}
        onKeyDown={event => {
          if (event.key === 'Enter') {
            event.preventDefault();
            commit();
            setOpen(false);
            engine.focus();
          } else if (event.key === 'Escape') {
            event.preventDefault();
            setDraft(null);
            setInvalid(false);
            setOpen(false);
            engine.focus();
          }
        }}
      />
      <DialogTrigger type="popover" placement="bottom" offset={6} isOpen={open} onClose={() => setOpen(false)} triggerRef={inputRef} moveFocusToDialog={false} returnFocusToTrigger={false}>
        <OfficePopoverSurface width={112}>
          <div ref={centerCurrentSize} data-font-size-list className="relative overflow-y-auto" style={{maxHeight: SIZE_LIST_HEIGHT, scrollbarWidth: 'none'}} onMouseDown={event => event.preventDefault()}>
            {fontSizeChoices(isChinese).map(value => (
              <OptionRow key={value} label={String(value)} checked={size === value} dataValue={String(value)} onSelect={() => pick(value)} />
            ))}
            {isChinese && CHINESE_SIZES.map(([value, name]) => <OptionRow key={name} label={name} onSelect={() => pick(value)} />)}
          </div>
        </OfficePopoverSurface>
      </DialogTrigger>
      <Tooltip label={<Trans message="Increase font size" />} placement="bottom">
        <button type="button" aria-label={trans(message('Increase font size'))} className={STEP} disabled={disabled} onMouseDown={event => event.preventDefault()} onClick={() => onStep(1)}>
          <PlusIcon size="xs" />
        </button>
      </Tooltip>
    </div>
  );
}
