import React, {ReactNode, useEffect, useMemo, useRef, useState} from 'react';
import clsx from 'clsx';
import {Button, Dialog, DialogBody, DialogFooter, DialogHeader, Option, type PrimitiveValue, Select, useDialogContext} from '../../../ui';
import {message, MessageDescriptor, Trans, useLocale} from '../../../i18n';
import {NumberField} from '../../../shell/number-field';

type DialogSizeProp = React.ComponentProps<typeof Dialog>['size'];

export function RefsDialog({
  title,
  size = 'md',
  footer,
  startAction,
  children,
  bodyClassName,
}: {
  title: MessageDescriptor;
  size?: DialogSizeProp;
  footer: ReactNode;
  startAction?: ReactNode;
  children: ReactNode;
  bodyClassName?: string;
}) {
  return (
    <Dialog size={size}>
      <DialogHeader>
        <Trans {...title} />
      </DialogHeader>
      <DialogBody className={bodyClassName}>{children}</DialogBody>
      <DialogFooter startAction={startAction}>{footer}</DialogFooter>
    </Dialog>
  );
}

export function CancelButton({label = message('Cancel')}: {label?: MessageDescriptor}) {
  const {close} = useDialogContext();
  return (
    <Button variant="text" onClick={() => close()}>
      <Trans {...label} />
    </Button>
  );
}

export function PrimaryButton({label, onClick, disabled}: {label: MessageDescriptor; onClick: () => void; disabled?: boolean}) {
  return (
    <Button variant="flat" color="primary" onClick={onClick} disabled={disabled}>
      <Trans {...label} />
    </Button>
  );
}

export function Label({children, className}: {children: ReactNode; className?: string}) {
  return <div className={clsx('mb-4 text-sm text-main', className)}>{children}</div>;
}

export function PickList<K extends string | number>({
  items,
  selected,
  onSelect,
  onActivate,
  height,
  empty,
  renderItem,
}: {
  items: {key: K; label?: ReactNode}[];
  selected: K | null | undefined;
  onSelect: (key: K) => void;
  onActivate?: (key: K) => void;
  height: number;
  empty?: ReactNode;
  renderItem?: (item: {key: K; label?: ReactNode}) => ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const row = ref.current?.querySelector('[aria-selected="true"]') as HTMLElement | null;
    row?.scrollIntoView({block: 'nearest'});
  }, [selected]);

  return (
    <div
      ref={ref}
      role="listbox"
      tabIndex={0}
      className="docs-scrollbar overflow-y-auto rounded-lg bg-chip p-4 outline-none"
      style={{height}}
      onKeyDown={event => {
        const index = items.findIndex(item => item.key === selected);
        if (event.key === 'ArrowDown' && index < items.length - 1) {
          event.preventDefault();
          onSelect(items[index + 1].key);
        } else if (event.key === 'ArrowUp' && index > 0) {
          event.preventDefault();
          onSelect(items[index - 1].key);
        } else if (event.key === 'Enter' && selected != null) {
          onActivate?.(selected);
        }
      }}
    >
      {items.length === 0 && <div className="px-10 py-8 text-sm text-muted">{empty}</div>}
      {items.map(item => (
        <div
          key={String(item.key)}
          role="option"
          aria-selected={item.key === selected}
          className={clsx('cursor-pointer truncate rounded-lg px-10 py-[5px] text-sm', item.key === selected ? 'bg-selected' : 'hover:bg-hover')}
          onClick={() => onSelect(item.key)}
          onDoubleClick={() => onActivate?.(item.key)}
        >
          {renderItem ? renderItem(item) : item.label}
        </div>
      ))}
    </div>
  );
}

export function NumberInput(props: {
  label?: ReactNode;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  decimals?: number;
  suffix?: string;
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
}) {
  return <NumberField size="md" {...props} />;
}

const REGIONAL_LANGUAGES: [number, string][] = [
  [0x0401, 'ar-SA'],
  [0x0c01, 'ar-EG'],
  [0x042c, 'az-Latn-AZ'],
  [0x0402, 'bg-BG'],
  [0x0405, 'cs-CZ'],
  [0x0406, 'da-DK'],
  [0x0c07, 'de-AT'],
  [0x0407, 'de-DE'],
  [0x0807, 'de-CH'],
  [0x0408, 'el-GR'],
  [0x0c09, 'en-AU'],
  [0x3809, 'en-ID'],
  [0x0809, 'en-GB'],
  [0x0409, 'en-US'],
  [0x0c0a, 'es-ES'],
  [0x080a, 'es-MX'],
  [0x040b, 'fi-FI'],
  [0x040c, 'fr-FR'],
  [0x100c, 'fr-CH'],
  [0x0421, 'id-ID'],
  [0x0410, 'it-IT'],
  [0x0810, 'it-CH'],
  [0x0411, 'ja-JP'],
  [0x0412, 'ko-KR'],
  [0x0426, 'lv-LV'],
  [0x040e, 'hu-HU'],
  [0x0413, 'nl-NL'],
  [0x0415, 'pl-PL'],
  [0x0416, 'pt-BR'],
  [0x0816, 'pt-PT'],
  [0x0419, 'ru-RU'],
  [0x041b, 'sk-SK'],
  [0x0424, 'sl-SI'],
  [0x281a, 'sr-Cyrl-RS'],
  [0x241a, 'sr-Latn-RS'],
  [0x081d, 'sv-FI'],
  [0x041d, 'sv-SE'],
  [0x041f, 'tr-TR'],
  [0x0422, 'uk-UA'],
  [0x042a, 'vi-VN'],
  [0x0804, 'zh-CN'],
  [0x0404, 'zh-TW'],
];

export function LanguageSelect({value, onChange, label}: {value: number; onChange: (value: number) => void; label?: ReactNode}) {
  const localeCode = useLocale();
  const options = useMemo(() => {
    let names: Intl.DisplayNames | null = null;
    try {
      names = new Intl.DisplayNames([localeCode || 'en'], {type: 'language'});
    } catch {}
    return REGIONAL_LANGUAGES.map(([lcid, tag]) => ({lcid, tag, name: names?.of(tag) ?? tag}));
  }, [localeCode]);
  return (
    <Select
      label={label}
      showSearchField
      selectedValue={value}
      onSelectionChange={(next: PrimitiveValue) => onChange(Number(next))}
    >
      {options.map(option => (
        <Option key={option.lcid} value={option.lcid} textLabel={option.name}>
          {option.name}
        </Option>
      ))}
    </Select>
  );
}

export function useDebounced<T>(value: T, delay: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return settled;
}

const CUSTOM_LABELS_KEY = 'docs.caption-labels';

export function readCustomLabels(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(CUSTOM_LABELS_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter(item => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

export function writeCustomLabels(labels: string[]) {
  try {
    localStorage.setItem(CUSTOM_LABELS_KEY, JSON.stringify(labels));
  } catch {}
}
