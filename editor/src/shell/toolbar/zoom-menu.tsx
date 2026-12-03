import {Trans} from '../../i18n';
import type {MenuNode} from '../../commands/command';
import {OptionRow} from '../menus/option-row';
import {ToolMenu} from './toolbar-kit';

export const ZOOM_PRESETS = [50, 75, 90, 100, 125, 150, 200];

interface ZoomMenuProps {
  percent: number;
  selected?: number | null;
  width: number;
  idPrefix: string;
  lead?: MenuNode[];
  presets?: number[];
  onZoom: (percent: number) => void;
}

export function ZoomMenu({percent, selected = percent, width, idPrefix, lead = [], presets = ZOOM_PRESETS, onZoom}: ZoomMenuProps) {
  return (
    <ToolMenu
      label={<Trans message="Zoom" />}
      width={width}
      triggerClassName="px-[3px]"
      trigger={<span className="w-[40px] text-center text-sm tabular-nums">{percent}%</span>}
      nodes={[
        ...lead,
        ...presets.map(value => ({
          type: 'custom' as const,
          id: `${idPrefix}-${value}`,
          render: (close: () => void) => (
            <OptionRow
              label={`${value}%`}
              checked={selected === value}
              onSelect={() => {
                close();
                onZoom(value);
              }}
            />
          ),
        })),
      ]}
    />
  );
}
