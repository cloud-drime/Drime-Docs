import {useEffect, useState} from 'react';
import clsx from 'clsx';
import {message, Trans, useTrans} from '../../../i18n';
import {MENU_ROW_RADIUS, Tooltip} from '../../../ui';
import {
  BreakIcon,
  CheckIcon,
  ColumnsIcon,
  DocumentAddIcon,
  HashtagIcon,
  HeaderFooterIcon,
  HyphenationIcon,
  LineNumbersIcon,
  MarginsIcon,
  MultiplePagesIcon,
  OrientationIcon,
  PageBackgroundIcon,
  PageSizeIcon,
  WatermarkIcon,
} from '@drime-docs/icons';
import {ColorPicker} from '../../../shell/color/color-picker';
import {cmd, MenuNode, sep} from '../../../commands/command';
import {useCommand, useEditorMode} from '../../../commands/command-context';
import {useEngine} from '../../../engine/engine-context';
import {MARGIN_PRESETS, MarginValues, PAGE_NUM_POSITIONS, PAGE_SIZES} from './constants';
import {CustomMarginGlyph, MarginPageGlyph} from './icons';
import {formatLength, useDocumentUnit, useUnitLabel} from './units';
import {readLastMargins, rgbToHex, hexToRgb} from './page-setup';
import {ColumnsPicker, useColumnsAvailable} from './columns-picker';

const ROW = clsx(
  'flex w-full items-center gap-12 px-10 text-left text-sm text-main outline-none whitespace-nowrap',
  'disabled:opacity-40 enabled:hover:bg-hover focus-visible:bg-hover',
  MENU_ROW_RADIUS,
);

const useCanEdit = () => useEditorMode() !== 'view';

function Check({checked}: {checked?: boolean | 'mixed'}) {
  return checked === true ? <CheckIcon size="sm" className="ml-auto flex-shrink-0" /> : null;
}

function PositionButton({entry, disabled, onPick}: {entry: (typeof PAGE_NUM_POSITIONS)[number]; disabled: boolean; onPick: () => void}) {
  const {trans} = useTrans();
  return (
    <Tooltip label={<Trans {...entry.label} />} placement="right">
      <button
        type="button"
        aria-label={trans(entry.label)}
        disabled={disabled}
        data-page-number-position={entry.id}
        className={clsx(
          'docs-press flex h-[22px] w-28 items-center justify-center rounded-md border border-divider text-muted outline-none transition-colors',
          'hover:border-primary hover:bg-primary/10 hover:text-primary focus-visible:border-primary focus-visible:bg-primary/10 focus-visible:text-primary',
          'disabled:pointer-events-none disabled:opacity-40',
        )}
        onClick={onPick}
      >
        <svg viewBox="0 0 10 6" width="10" height="6" aria-hidden="true" focusable="false">
          <rect x="0.5" y="0.5" width="9" height="5" rx="2.5" fill="currentColor" />
        </svg>
      </button>
    </Tooltip>
  );
}

export function PageNumberDiagram({close}: {close?: () => void}) {
  const engine = useEngine();
  const {enabled, run} = useCommand('layout.page-number-at');
  const [top, bottom] = [PAGE_NUM_POSITIONS.slice(0, 3), PAGE_NUM_POSITIONS.slice(3)];
  const pick = (entry: (typeof PAGE_NUM_POSITIONS)[number]) => {
    close?.();
    run({where: entry.where, align: entry.align});
    engine.focus();
  };
  return (
    <div className="flex w-[176px] flex-col rounded-lg border border-divider bg-paper px-10">
      <div className="flex justify-between border-b border-dashed border-divider py-8">
        {top.map(entry => (
          <PositionButton key={entry.id} entry={entry} disabled={!enabled} onPick={() => pick(entry)} />
        ))}
      </div>
      <div className="flex flex-col gap-8 px-2 py-14" aria-hidden="true">
        {[100, 84, 100, 92, 56].map((width, index) => (
          <span key={index} className="h-6 rounded-full bg-hover" style={{width: `${width}%`}} />
        ))}
      </div>
      <div className="flex justify-between border-t border-dashed border-divider py-8">
        {bottom.map(entry => (
          <PositionButton key={entry.id} entry={entry} disabled={!enabled} onPick={() => pick(entry)} />
        ))}
      </div>
    </div>
  );
}

const PAGE_NUMBER_ITEMS: MenuNode[] = [
  {
    type: 'custom',
    id: 'layout.page-number-diagram',
    render: close => (
      <div className="flex flex-col gap-8 px-10 pb-6 pt-8">
        <span className="text-xs text-muted">
          <Trans message="Select position" />
        </span>
        <PageNumberDiagram close={close} />
      </div>
    ),
  },
  sep,
  cmd('layout.page-numbering'),
];

function MarginRow({commandId, value, close}: {commandId: string; value: MarginValues; close: () => void}) {
  const {enabled, checked, label, run} = useCommand(commandId);
  const unit = useDocumentUnit();
  const suffix = useUnitLabel(unit);
  const [top, left, bottom, right] = value;
  const length = (mm: number) => formatLength(mm, unit, suffix);
  return (
    <button
      type="button"
      role="menuitemcheckbox"
      aria-checked={checked === true}
      disabled={!enabled}
      data-command={commandId}
      className={clsx(ROW, 'min-h-[60px] py-8')}
      onClick={() => {
        close();
        run();
      }}
    >
      <span className="flex w-28 flex-shrink-0 items-center justify-center">
        <MarginPageGlyph top={top} left={left} bottom={bottom} right={right} />
      </span>
      <span className="min-w-0 flex-auto">
        <span className="block">
          <Trans {...label} />
        </span>
        <span className="block text-xs text-muted">
          <Trans message="Top :top, bottom :bottom" values={{top: length(top), bottom: length(bottom)}} />
        </span>
        <span className="block text-xs text-muted">
          <Trans message="Right :right, left :left" values={{right: length(right), left: length(left)}} />
        </span>
      </span>
      <Check checked={checked} />
    </button>
  );
}

function LastMarginRow({close}: {close: () => void}) {
  const value = readLastMargins();
  return value ? <MarginRow commandId="layout.margins-last" value={value} close={close} /> : null;
}

function CustomMarginRow({close}: {close: () => void}) {
  const {enabled, label, run} = useCommand('layout.margins-custom');
  return (
    <button
      type="button"
      role="menuitem"
      disabled={!enabled}
      data-command="layout.margins-custom"
      className={clsx(ROW, 'min-h-[52px] py-8')}
      onClick={() => {
        close();
        run();
      }}
    >
      <span className="flex w-28 flex-shrink-0 items-center justify-center">
        <CustomMarginGlyph />
      </span>
      <span className="min-w-0 flex-auto">
        <span className="block">
          <Trans {...label} />
        </span>
        <span className="block text-xs text-muted">
          <Trans message="Adjust settings" />
        </span>
      </span>
    </button>
  );
}

function SizeRow({commandId, size, close}: {commandId: string; size: [number, number]; close: () => void}) {
  const {enabled, checked, label, run} = useCommand(commandId);
  const unit = useDocumentUnit();
  const suffix = useUnitLabel(unit);
  return (
    <button
      type="button"
      role="menuitemcheckbox"
      aria-checked={checked === true}
      disabled={!enabled}
      data-command={commandId}
      className={clsx(ROW, 'h-40')}
      onClick={() => {
        close();
        run();
      }}
    >
      <span className="flex-auto">
        <Trans {...label} />
      </span>
      <span className="pl-24 text-xs text-muted">
        {formatLength(size[0], unit, suffix)} × {formatLength(size[1], unit, suffix)}
      </span>
      <Check checked={checked} />
    </button>
  );
}

function PageColorPanel({close}: {close: () => void}) {
  const engine = useEngine();
  const {enabled, run} = useCommand('layout.page-color');
  const [color, setColor] = useState('');

  useEffect(() => {
    let cancelled = false;
    engine.client.host<[number, number, number] | null>('layoutGetPageColor').then(value => {
      if (!cancelled) setColor(value ? rgbToHex(value) : '');
    });
    return () => {
      cancelled = true;
    };
  }, [engine]);

  return (
    <div className={clsx(!enabled && 'pointer-events-none opacity-40')}>
      <ColorPicker
        value={color || null}
        title={<Trans message="Page background" />}
        empty={[
          {
            kind: 'none',
            label: <Trans message="No fill" />,
            active: color === '',
            onPick: () => {
              setColor('');
              run(null);
            },
          },
        ]}
        onChange={hex => {
          setColor(hex);
          run(hexToRgb(hex));
        }}
        onDone={close}
      />
    </div>
  );
}

const HEADER_FOOTER_ITEMS: MenuNode[] = [
  cmd('layout.edit-header'),
  cmd('layout.edit-footer'),
  sep,
  cmd('layout.remove-header'),
  cmd('layout.remove-footer'),
  sep,
  cmd('layout.page-number-current'),
  cmd('layout.page-count'),
  sep,
  cmd('layout.close-header-footer'),
];

const BREAK_ITEMS: MenuNode[] = [
  cmd('layout.break-page'),
  cmd('layout.break-column'),
  {
    type: 'submenu',
    id: 'layout.break-section',
    label: message('Section break'),
    icon: <MultiplePagesIcon size="sm" />,
    useEnabled: useCanEdit,
    items: [
      cmd('layout.break-section-next'),
      cmd('layout.break-section-continuous'),
      cmd('layout.break-section-even'),
      cmd('layout.break-section-odd'),
    ],
  },
];

export const INSERT_MENU: MenuNode[] = [
  sep,
  {
    type: 'submenu',
    id: 'layout.headers-footers',
    label: message('Headers and footers'),
    icon: <HeaderFooterIcon size="sm" />,
    useEnabled: useCanEdit,
    items: HEADER_FOOTER_ITEMS,
  },
  {
    type: 'submenu',
    id: 'layout.page-numbers',
    label: message('Page numbers'),
    icon: <HashtagIcon size="sm" />,
    useEnabled: useCanEdit,
    items: PAGE_NUMBER_ITEMS,
  },
  {
    type: 'submenu',
    id: 'layout.breaks',
    label: message('Break'),
    icon: <BreakIcon size="sm" />,
    useEnabled: useCanEdit,
    items: BREAK_ITEMS,
  },
  cmd('layout.empty-page', {icon: <DocumentAddIcon size="sm" />}),
  sep,
  cmd('layout.insert-field'),
];

const COLUMN_ITEMS: MenuNode[] = [{type: 'custom', id: 'layout.columns-picker', render: close => <ColumnsPicker close={close} />}];

const MARGIN_ITEMS: MenuNode[] = [
  ...MARGIN_PRESETS.map(
    (entry): MenuNode => ({
      type: 'custom',
      id: `layout.margins-${entry.id}-row`,
      render: close => <MarginRow commandId={`layout.margins-${entry.id}`} value={entry.value} close={close} />,
    }),
  ),
  {type: 'custom', id: 'layout.margins-last-row', render: close => <LastMarginRow close={close} />},
  sep,
  {type: 'custom', id: 'layout.margins-custom-row', render: close => <CustomMarginRow close={close} />},
];

const SIZE_ITEMS: MenuNode[] = [
  ...PAGE_SIZES.filter(entry => !entry.dialogOnly).map(
    (entry): MenuNode => ({
      type: 'custom',
      id: `layout.size-${entry.id}-row`,
      render: close => <SizeRow commandId={`layout.size-${entry.id}`} size={entry.size} close={close} />,
    }),
  ),
  sep,
  cmd('layout.size-custom'),
];

export const FORMAT_MENU: MenuNode[] = [
  sep,
  {
    type: 'submenu',
    id: 'layout.columns',
    label: message('Columns'),
    icon: <ColumnsIcon size="sm" />,
    useEnabled: useColumnsAvailable,
    items: COLUMN_ITEMS,
  },
  {
    type: 'submenu',
    id: 'layout.orientation',
    label: message('Page orientation'),
    icon: <OrientationIcon size="sm" />,
    useEnabled: useCanEdit,
    items: [cmd('layout.orientation-portrait'), cmd('layout.orientation-landscape')],
  },
  {
    type: 'submenu',
    id: 'layout.size',
    label: message('Page size'),
    icon: <PageSizeIcon size="sm" />,
    useEnabled: useCanEdit,
    items: SIZE_ITEMS,
  },
  {
    type: 'submenu',
    id: 'layout.margins',
    label: message('Page margins'),
    icon: <MarginsIcon size="sm" />,
    useEnabled: useCanEdit,
    items: MARGIN_ITEMS,
  },
  {
    type: 'submenu',
    id: 'layout.page-background',
    label: message('Page background'),
    icon: <PageBackgroundIcon size="sm" />,
    useEnabled: useCanEdit,
    items: [{type: 'custom', id: 'layout.page-color-panel', render: close => <PageColorPanel close={close} />}],
  },
  {
    type: 'submenu',
    id: 'layout.watermarks',
    label: message('Watermark'),
    icon: <WatermarkIcon size="sm" />,
    useEnabled: useCanEdit,
    items: [cmd('layout.watermark'), cmd('layout.watermark-remove')],
  },
  {
    type: 'submenu',
    id: 'layout.line-numbers',
    label: message('Line numbers'),
    icon: <LineNumbersIcon size="sm" />,
    useEnabled: useCanEdit,
    items: [
      cmd('layout.line-numbers-none', {icon: false}),
      cmd('layout.line-numbers-continuous'),
      cmd('layout.line-numbers-page'),
      cmd('layout.line-numbers-section'),
      sep,
      cmd('layout.line-numbers-suppress'),
      sep,
      cmd('layout.line-numbers-custom'),
    ],
  },
  {
    type: 'submenu',
    id: 'layout.hyphenation',
    label: message('Hyphenation'),
    icon: <HyphenationIcon size="sm" />,
    useEnabled: useCanEdit,
    items: [cmd('layout.hyphenation-none', {icon: false}), cmd('layout.hyphenation-auto'), sep, cmd('layout.hyphenation-custom')],
  },
  sep,
];
