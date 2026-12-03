import {type MouseEvent, ReactNode, useState} from 'react';
import clsx from 'clsx';
import {
  AlignCenterIcon,
  AlignJustifyIcon,
  AlignLeftIcon,
  AlignRightIcon,
  BorderAllIcon,
  BorderBottomIcon,
  BorderInnerHorizontalIcon,
  BorderInnerIcon,
  BorderInnerVerticalIcon,
  BorderLeftIcon,
  BorderNoneIcon,
  BorderOuterIcon,
  BorderRightIcon,
  BorderTopIcon,
  MergeCellsIcon,
  VerticalAlignBottomIcon,
  VerticalAlignMiddleIcon,
  VerticalAlignTopIcon,
  WrapTextIcon,
} from '@drime-docs/icons';
import {message, type MessageDescriptor, Trans, useTrans} from '../../../i18n';
import {ConfirmationDialog, Tooltip} from '../../../ui';
import {cmd} from '../../../commands/command';
import {useEngine, type EngineHandle} from '../../../engine/engine-context';
import {deferred} from '../../../shell/deferred';
import {TOOL_CONTROL, TOOL_ICON, ToolButton, ToolDropdown, ToolMenu} from '../../../shell/toolbar/toolbar-kit';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {BorderDiagonalDownIcon, BorderDiagonalUpIcon, WrapClipIcon, WrapOverflowIcon} from './icons';
import {MERGE, useCanFormatCells, useCellFormat} from './state';

export const BorderPanel = deferred(() => import('./border-panel').then(module => module.BorderPanel), () => <div className="h-[152px] w-[206px]" />);

export async function mergeCells(engine: EngineHandle, how: number) {
  const result = await engine.client.host<string>('cellMerge', how, false);
  if (result !== 'confirm') return;
  const confirmed = await openEngineDialog(engine, ConfirmationDialog, {
    title: <Trans message="Merge cells" />,
    body: <Trans message="Only the data from the upper-left cell will remain in the merged cell. Merge anyway?" />,
    confirm: <Trans message="Merge" />,
  });
  if (confirmed) await engine.client.host('cellMerge', how, true);
}

export function MergeControl() {
  const merged = useCellFormat(format => format.merge === MERGE.merge, false);
  return (
    <div className="flex items-center">
      <ToolButton id={merged ? 'format.unmerge' : 'format.merge-center'} icon={<MergeCellsIcon size="sm" />} />
      <ToolMenu
        label={<Trans message="Merge options" />}
        name="merge"
        trigger={null}
        disabled={!useCanFormatCells()}
        nodes={[cmd('format.merge-center'), cmd('format.merge-across'), cmd('format.merge-cells'), cmd('format.unmerge')]}
      />
    </div>
  );
}

export type BorderPreset = 'all' | 'inner' | 'inner-h' | 'inner-v' | 'outer' | 'left' | 'top' | 'right' | 'bottom' | 'none' | 'diagonal-down' | 'diagonal-up';

export const BORDER_PRESETS: {id: BorderPreset; label: MessageDescriptor; icon: ReactNode}[][] = [
  [
    {id: 'all', label: message('All borders'), icon: <BorderAllIcon size="sm" />},
    {id: 'inner', label: message('Inner borders'), icon: <BorderInnerIcon size="sm" />},
    {id: 'inner-h', label: message('Horizontal borders'), icon: <BorderInnerHorizontalIcon size="sm" />},
    {id: 'inner-v', label: message('Vertical borders'), icon: <BorderInnerVerticalIcon size="sm" />},
    {id: 'outer', label: message('Outside borders'), icon: <BorderOuterIcon size="sm" />},
    {id: 'diagonal-down', label: message('Diagonal down border'), icon: <BorderDiagonalDownIcon size="sm" />},
  ],
  [
    {id: 'left', label: message('Left border'), icon: <BorderLeftIcon size="sm" />},
    {id: 'top', label: message('Top border'), icon: <BorderTopIcon size="sm" />},
    {id: 'right', label: message('Right border'), icon: <BorderRightIcon size="sm" />},
    {id: 'bottom', label: message('Bottom border'), icon: <BorderBottomIcon size="sm" />},
    {id: 'none', label: message('No borders'), icon: <BorderNoneIcon size="sm" />},
    {id: 'diagonal-up', label: message('Diagonal up border'), icon: <BorderDiagonalUpIcon size="sm" />},
  ],
];

const keepFocus = (event: MouseEvent) => event.preventDefault();

const PRESET_ICON = Object.fromEntries(BORDER_PRESETS.flat().map(item => [item.id, item]));

export function BordersControl() {
  const engine = useEngine();
  const {trans} = useTrans();
  const enabled = useCanFormatCells();
  const [last, setLast] = useState<BorderPreset>('outer');
  const [style, setStyle] = useState('Thin');
  const [color, setColor] = useState<string | null>(null);
  const apply = (preset: BorderPreset) => {
    setLast(preset);
    void engine.client.host('cellBorders', preset, style, color);
  };
  const current = PRESET_ICON[last];
  return (
    <div className="flex items-center">
      <Tooltip label={<Trans {...current.label} />} placement="bottom">
        <button
          type="button"
          aria-label={trans(current.label)}
          disabled={!enabled}
          data-command="format.borders"
          className={clsx(TOOL_CONTROL, TOOL_ICON, 'hover:bg-hover')}
          onMouseDown={keepFocus}
          onClick={() => {
            apply(last);
            engine.focus();
          }}
        >
          {current.icon}
        </button>
      </Tooltip>
      <ToolDropdown label={<Trans message="Borders" />} name="borders" trigger={null} disabled={!enabled}>
        {close => (
          <BorderPanel
            style={style}
            color={color}
            onStyle={setStyle}
            onColor={setColor}
            onPick={preset => {
              close();
              apply(preset);
            }}
          />
        )}
      </ToolDropdown>
    </div>
  );
}

const ALIGN_ICONS = {left: <AlignLeftIcon size="sm" />, center: <AlignCenterIcon size="sm" />, right: <AlignRightIcon size="sm" />, justify: <AlignJustifyIcon size="sm" />};
const VALIGN_ICONS = {top: <VerticalAlignTopIcon size="sm" />, middle: <VerticalAlignMiddleIcon size="sm" />, bottom: <VerticalAlignBottomIcon size="sm" />};

export function AlignControl() {
  const align = useCellFormat(format => format.align, null);
  return (
    <ToolMenu
      label={<Trans message="Horizontal align" />}
      name="align"
      disabled={!useCanFormatCells()}
      trigger={ALIGN_ICONS[align ?? 'left']}
      nodes={[cmd('format.align-left'), cmd('format.align-center'), cmd('format.align-right'), cmd('format.align-justify')]}
    />
  );
}

export function VerticalAlignControl() {
  const valign = useCellFormat(format => format.valign, 'bottom');
  return (
    <ToolMenu
      label={<Trans message="Vertical align" />}
      name="valign"
      disabled={!useCanFormatCells()}
      trigger={VALIGN_ICONS[valign ?? 'bottom']}
      nodes={[cmd('format.valign-top'), cmd('format.valign-middle'), cmd('format.valign-bottom')]}
    />
  );
}

export function WrapControl() {
  const mode = useCellFormat(format => (format.wrap ? 'wrap' : format.shrink ? 'clip' : 'overflow'), 'overflow');
  const icon = mode === 'wrap' ? <WrapTextIcon size="sm" /> : mode === 'clip' ? <WrapClipIcon size="sm" /> : <WrapOverflowIcon size="sm" />;
  return (
    <ToolMenu
      label={<Trans message="Text wrapping" />}
      name="wrap"
      disabled={!useCanFormatCells()}
      trigger={icon}
      nodes={[cmd('format.wrap-overflow'), cmd('format.wrap-wrap'), cmd('format.wrap-clip')]}
    />
  );
}
