import {ReactNode} from 'react';
import clsx from 'clsx';
import {CheckIcon, FillColorIcon, ImageIcon, LayersIcon, PenIcon, SettingsIcon} from '@drime-docs/icons';
import {message, MessageDescriptor, Trans, useTrans} from '../../../i18n';
import {Tooltip} from '../../../ui';
import {cmd, MenuNode, sep} from '../../../commands/command';
import {useCommand, useCommandRunner, useEditorMode} from '../../../commands/command-context';
import {useEngineValue} from '../../../engine/engine-context';
import {TOOL_CONTROL, ToolButton, ToolDropdown, ToolGroup, ToolMenu} from '../../../shell/toolbar/toolbar-kit';
import {ColorTool} from '../../../shell/color/color-tool';
import {MENU_ROW} from '../../../shell/menus/menu-rows';
import {LineDashIcon, LineWeightIcon} from './icons';
import {LinePreview} from '../../../media/parts';
import {WRAP} from '../../../media/constants';
import {useObjectSelection} from './object-commands';
import {ObjectKind, ObjectSelection, selectionOf} from './object-wire';
import {isKnownCommand} from './run-action';
import {IMAGE_ALIGN, imageAlignCommand} from './image-align';
import {TableTools} from '../tables';

export function useObjectKind(): ObjectKind | null {
  return useEngineValue('asc_onFocusObject', args => selectionOf(args)?.kind ?? null, null);
}

const known = (nodes: MenuNode[]) => nodes.filter(node => node.type !== 'command' || isKnownCommand(node.id));

const WRAP_COMMANDS: Record<number, string> = {
  [WRAP.Inline]: 'media.wrap-inline',
  [WRAP.Square]: 'media.wrap-square',
  [WRAP.Tight]: 'media.wrap-tight',
  [WRAP.Through]: 'media.wrap-through',
  [WRAP.TopAndBottom]: 'media.wrap-top-bottom',
  [WRAP.Behind]: 'media.wrap-behind',
  [WRAP.InFront]: 'media.wrap-in-front',
};
const WRAP_NODES: MenuNode[] = [
  cmd('media.wrap-inline'),
  sep,
  cmd('media.wrap-square'),
  cmd('media.wrap-tight'),
  cmd('media.wrap-through'),
  cmd('media.wrap-top-bottom'),
  sep,
  cmd('media.wrap-in-front'),
  cmd('media.wrap-behind'),
];
const ARRANGE_NODES: MenuNode[] = [cmd('media.bring-to-front'), cmd('media.bring-forward'), cmd('media.send-backward'), cmd('media.send-to-back')];
const REPLACE_NODES: MenuNode[] = [cmd('media.replace-from-device'), cmd('media.replace-from-url'), cmd('media.replace-from-storage')];

const WEIGHTS = [0.5, 1, 1.5, 2.25, 3, 4.5, 6];
const DASHES: {value: number; label: MessageDescriptor; pattern?: string; round?: boolean}[] = [
  {value: 6, label: message('Solid')},
  {value: 10, label: message('Round dot'), pattern: '0.01 4', round: true},
  {value: 7, label: message('Square dot'), pattern: '2 2'},
  {value: 0, label: message('Dash'), pattern: '6 4'},
  {value: 1, label: message('Dash dot'), pattern: '6 3 1.5 3'},
  {value: 3, label: message('Long dash'), pattern: '12 4'},
  {value: 4, label: message('Long dash dot'), pattern: '12 3 1.5 3'},
  {value: 5, label: message('Long dash dot dot'), pattern: '12 3 1.5 3 1.5 3'},
];

function useEditable(selection: ObjectSelection | null) {
  const mode = useEditorMode();
  return mode !== 'view' && !!selection && !selection.locked;
}

function LineRow({checked, label, preview, onPick}: {checked: boolean; label: ReactNode; preview: ReactNode; onPick: () => void}) {
  return (
    <button type="button" role="menuitemradio" aria-checked={checked} className={MENU_ROW} onClick={onPick}>
      {preview}
      <span className="min-w-0 flex-auto">{label}</span>
      {checked && <CheckIcon size="sm" className="flex-shrink-0" />}
    </button>
  );
}

function LineWeightTool({selection, disabled}: {selection: ObjectSelection; disabled: boolean}) {
  const run = useCommandRunner();
  return (
    <ToolDropdown label={<Trans message="Border weight" />} name="shape-line-weight" disabled={disabled} width={220} trigger={<LineWeightIcon size="sm" />}>
      {close => (
        <div role="group">
          {WEIGHTS.map(pt => (
            <LineRow
              key={pt}
              checked={Math.abs(selection.line.pt - pt) < 0.01}
              label={<Trans message=":size pt" values={{size: pt}} />}
              preview={<LinePreview width={Math.min(pt * 1.33, 8)} />}
              onPick={() => {
                close();
                run('context.shape-line-weight', pt);
              }}
            />
          ))}
        </div>
      )}
    </ToolDropdown>
  );
}

function LineDashTool({selection, disabled}: {selection: ObjectSelection; disabled: boolean}) {
  const run = useCommandRunner();
  return (
    <ToolDropdown label={<Trans message="Border dash" />} name="shape-line-dash" disabled={disabled} width={260} trigger={<LineDashIcon size="sm" />}>
      {close => (
        <div role="group">
          {DASHES.map(dash => (
            <LineRow
              key={dash.value}
              checked={selection.line.color !== null && selection.line.dash === dash.value}
              label={<Trans {...dash.label} />}
              preview={<LinePreview width={2} pattern={dash.pattern} round={dash.round} />}
              onPick={() => {
                close();
                run('context.shape-line-dash', dash.value);
              }}
            />
          ))}
        </div>
      )}
    </ToolDropdown>
  );
}

function CommandIcon({id}: {id: string}) {
  const {command} = useCommand(id);
  return <>{command.icon}</>;
}

function WrapTool({selection, disabled}: {selection: ObjectSelection; disabled: boolean}) {
  const current = WRAP_COMMANDS[selection.wrap ?? WRAP.Square] ?? WRAP_COMMANDS[WRAP.Square];
  if (!isKnownCommand(current)) return null;
  return (
    <ToolMenu
      label={<Trans message="Text wrapping" />}
      name="object-wrap"
      disabled={disabled || !selection.canWrap}
      width={240}
      trigger={<CommandIcon id={current} />}
      nodes={known(WRAP_NODES)}
    />
  );
}

function ArrangeTool({disabled}: {disabled: boolean}) {
  return <ToolMenu label={<Trans message="Arrange" />} name="object-arrange" disabled={disabled} width={240} trigger={<LayersIcon size="sm" />} nodes={known(ARRANGE_NODES)} />;
}

function SettingsTool({id}: {id: string}) {
  const {enabled, run} = useCommand(id);
  const {trans} = useTrans();
  const label = message('All settings');
  return (
    <Tooltip label={<Trans {...label} />} placement="bottom">
      <button
        type="button"
        aria-label={trans(label)}
        disabled={!enabled}
        data-command={id}
        data-object-settings=""
        className={clsx(TOOL_CONTROL, 'gap-6 px-10 text-sm hover:bg-hover')}
        onMouseDown={event => event.preventDefault()}
        onClick={() => run()}
      >
        <SettingsIcon size="sm" />
        <Trans {...label} />
      </button>
    </Tooltip>
  );
}

function Known({id, children}: {id: string; children: ReactNode}) {
  return isKnownCommand(id) ? <>{children}</> : null;
}

function AlignTools({selection}: {selection: ObjectSelection}) {
  return (
    <ToolGroup>
      {IMAGE_ALIGN.map(({side, label, icon}) => {
        const id = imageAlignCommand(selection.wrap, side);
        return isKnownCommand(id) ? <ToolButton key={id} id={id} icon={icon} label={label} /> : null;
      })}
    </ToolGroup>
  );
}

function DrawingTools({selection}: {selection: ObjectSelection}) {
  const run = useCommandRunner();
  const editable = useEditable(selection);
  const {kind} = selection;
  return (
    <>
      {kind === 'shape' && (
        <ToolGroup>
          <ColorTool
            label={<Trans message="Fill color" />}
            name="shape-fill"
            glyph={<FillColorIcon size="xs" />}
            value={selection.fill}
            emptyLabel={<Trans message="No fill" />}
            disabled={!editable || !selection.canFill}
            onPick={color => run('context.shape-fill', color)}
          />
          <ColorTool
            label={<Trans message="Border color" />}
            name="shape-line-color"
            glyph={<PenIcon size="xs" />}
            value={selection.line.color}
            emptyLabel={<Trans message="No line" />}
            disabled={!editable}
            onPick={color => run('context.shape-line-color', color)}
          />
          <LineWeightTool selection={selection} disabled={!editable} />
          <LineDashTool selection={selection} disabled={!editable} />
        </ToolGroup>
      )}
      {kind === 'image' && (
        <ToolGroup>
          <ToolMenu label={<Trans message="Replace image" />} name="image-replace" disabled={!editable} width={260} trigger={<ImageIcon size="sm" />} nodes={known(REPLACE_NODES)} />
          <Known id="media.crop">
            <ToolButton id="media.crop" />
          </Known>
        </ToolGroup>
      )}
      {kind === 'chart' && (
        <Known id="media.edit-chart-data">
          <ToolGroup>
            <ToolButton id="media.edit-chart-data" />
          </ToolGroup>
        </Known>
      )}
      <AlignTools selection={selection} />
      <ToolGroup>
        <WrapTool selection={selection} disabled={!editable} />
        <ArrangeTool disabled={!editable} />
      </ToolGroup>
      <Known id="media.settings">
        <ToolGroup>
          <SettingsTool id="media.settings" />
        </ToolGroup>
      </Known>
    </>
  );
}

export function ObjectTools() {
  const selection = useObjectSelection();
  if (!selection) return null;
  return (
    <div data-object-toolbar={selection.kind} className="flex items-center gap-4">
      {selection.kind === 'table' ? <TableTools /> : <DrawingTools selection={selection} />}
    </div>
  );
}
