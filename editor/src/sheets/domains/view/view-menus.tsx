import {Fragment} from 'react';
import {EditIcon, ShowIcon} from '@drime-docs/icons';
import {Trans, type MessageDescriptor, message} from '../../../i18n';
import {MenuDivider} from '../../../ui';
import {useCommand, useEditorMode} from '../../../commands/command-context';
import {OptionRow} from '../../../shell/menus/option-row';
import {ZOOM_PRESETS} from '../../../shell/toolbar/zoom-menu';
import {useEngine, useEngineValue} from '../../../engine/engine-context';
import {useSheetList} from '../tabs/sheet-state';
import {columnLetter} from '../cells/selection';
import {useApplyMode} from './mode-selector';
import {useViewState} from './view-state';
import {useZoomPercent} from './zoom-control';

interface FreezeChoice {
  key: string;
  label: MessageDescriptor;
  row: number;
  col: number;
  checked?: boolean;
}

export function FreezeRows({close}: {close: () => void}) {
  const {run, enabled} = useCommand('view.freeze-at');
  const frozen = useViewState(state => state.frozen);
  const selection = useViewState(state => state.selection);
  const rows = frozen?.row ?? 0;
  const cols = frozen?.col ?? 0;
  const known = frozen !== null;
  const lastRow = selection ? selection.r2 + 1 : 0;
  const lastCol = selection ? selection.c2 + 1 : 0;

  const groups: FreezeChoice[][] = [];
  if (selection && selection.r1 > 0 && selection.c1 > 0 && selection.r1 < 1000 && selection.c1 < 200) {
    groups.push([
      {
        key: 'both',
        label: message('Up to row :row and column :column', {values: {row: selection.r1, column: columnLetter(selection.c1 - 1)}}),
        row: selection.r1,
        col: selection.c1,
        checked: known && rows === selection.r1 && cols === selection.c1,
      },
    ]);
  }
  const rowChoices: FreezeChoice[] = [
    {key: 'row-0', label: message('No rows'), row: 0, col: cols, checked: known && rows === 0},
    {key: 'row-1', label: message('1 row'), row: 1, col: cols, checked: known && rows === 1},
    {key: 'row-2', label: message('2 rows'), row: 2, col: cols, checked: known && rows === 2},
  ];
  if (lastRow > 2 && lastRow < 1000) rowChoices.push({key: 'row-n', label: message('Up to row :row', {values: {row: lastRow}}), row: lastRow, col: cols, checked: known && rows === lastRow});
  const colChoices: FreezeChoice[] = [
    {key: 'col-0', label: message('No columns'), row: rows, col: 0, checked: known && cols === 0},
    {key: 'col-1', label: message('1 column'), row: rows, col: 1, checked: known && cols === 1},
    {key: 'col-2', label: message('2 columns'), row: rows, col: 2, checked: known && cols === 2},
  ];
  if (lastCol > 2 && lastCol < 200) colChoices.push({key: 'col-n', label: message('Up to column :column', {values: {column: columnLetter(lastCol - 1)}}), row: rows, col: lastCol, checked: known && cols === lastCol});
  groups.push(rowChoices, colChoices);

  return (
    <div data-sheets-freeze>
      {groups.map((group, index) => (
        <Fragment key={index}>
          {index > 0 && <MenuDivider />}
          {group.map(choice => (
            <OptionRow
              key={choice.key}
              dataValue={choice.key}
              label={<Trans {...choice.label} />}
              checked={choice.checked}
              disabled={!enabled}
              onSelect={() => {
                close();
                run({row: choice.row, col: choice.col});
              }}
            />
          ))}
        </Fragment>
      ))}
      <MenuDivider />
      <OptionRow
        dataValue="none"
        label={<Trans message="Unfreeze all" />}
        disabled={!enabled || (known && rows === 0 && cols === 0)}
        onSelect={() => {
          close();
          run({row: 0, col: 0});
        }}
      />
    </div>
  );
}

export function ModeRows({close}: {close: () => void}) {
  const mode = useEditorMode();
  const apply = useApplyMode();
  const canEdit = useEngineValue('docs:can-edit', args => args[0] !== false, true);
  const options: [typeof mode, MessageDescriptor][] = [
    ['edit', message('Edit')],
    ['view', message('View')],
  ];
  return (
    <div>
      {options.map(([value, label]) => (
        <OptionRow
          key={value}
          dataValue={value}
          icon={value === 'edit' ? <EditIcon size="sm" /> : <ShowIcon size="sm" />}
          label={<Trans {...label} />}
          checked={mode === value}
          disabled={value === 'edit' && !canEdit}
          onSelect={() => {
            close();
            if (mode !== value) apply(value as 'edit' | 'view');
          }}
        />
      ))}
    </div>
  );
}

export function HiddenSheetRows({close}: {close: () => void}) {
  const {sheets} = useSheetList();
  const {run, enabled} = useCommand('tabs.unhide');
  const hidden = sheets.filter(sheet => sheet.hidden);
  return (
    <div>
      {hidden.map(sheet => (
        <OptionRow
          key={sheet.index}
          dataValue={String(sheet.index)}
          icon={<span className="block h-12 w-12 rounded-full" style={{background: sheet.color ?? 'rgb(var(--docs-fg-base) / 0.16)'}} />}
          label={sheet.name}
          disabled={!enabled}
          onSelect={() => {
            close();
            run(sheet.index);
          }}
        />
      ))}
    </div>
  );
}

export function useHasHiddenSheets() {
  return useSheetList().sheets.some(sheet => sheet.hidden);
}

export function ZoomRows({close}: {close: () => void}) {
  const percent = useZoomPercent();
  const engine = useEngine();
  return (
    <div>
      {ZOOM_PRESETS.map(value => (
        <OptionRow
          key={value}
          dataValue={String(value)}
          label={`${value}%`}
          checked={percent === value}
          onSelect={() => {
            close();
            void engine.client.call('asc_setZoom', value / 100);
          }}
        />
      ))}
    </div>
  );
}
