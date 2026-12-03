import React, {useEffect} from 'react';
import {
  AlignCenterIcon,
  AlignJustifyIcon,
  AlignLeftIcon,
  AlignRightIcon,
  ImageIcon,
  LineSpacingIcon,
  TitleCaseIcon,
} from '@drime-docs/icons';
import {message, MessageDescriptor, Trans} from '../i18n';
import {cmd} from '../commands/command';
import {ToolButton, ToolGroup, ToolMenu} from '../shell/toolbar/toolbar-kit';
import {useEngine, useEngineCall, useEngineValue} from '../engine/engine-context';
import {useCommand, useEditorMode} from '../commands/command-context';
import {ALIGN} from './commands/text-commands';
import {MEDIA_IMAGE_SOURCES} from './domains/media';
import {AddCommentToolButton} from './domains/review';
import {useChromeMode} from './domains/review/mode-selector';
import {ObjectTools, useObjectKind} from './domains/context';
import type {ObjectKind} from './domains/context/object-wire';
import {isKnownCommand} from './domains/context/run-action';
import {ZoomControl} from './domains/home/zoom-control';
import {StyleControl} from './domains/home/style-controls';
import {FontNameControl, FontSizeControl} from './domains/home/font-controls';
import {FontColorControl, HighlightControl} from './domains/home/color-controls';
import {BulletsControl, MultilevelControl, NumberingControl} from './domains/home/list-controls';
import {lineSpacingNodes, CHANGE_CASE_NODES} from './domains/home/home-menus';
import {ResponsiveToolbar, ToolbarGroup} from '../shell/toolbar/responsive-toolbar';
import {ToolSlide} from '../shell/toolbar/tool-slide';
import {alignLocked, lineSpaceLocked, PARA_MARKS_KEY, textLocked, useHomeState} from './domains/home/home-state';

function ForeignTool({id}: {id: string}) {
  return isKnownCommand(id) ? <ToolButton id={id} /> : null;
}

const ALIGN_ICONS: Record<number, React.ReactNode> = {
  [ALIGN.left]: <AlignLeftIcon size="sm" />,
  [ALIGN.center]: <AlignCenterIcon size="sm" />,
  [ALIGN.right]: <AlignRightIcon size="sm" />,
  [ALIGN.justify]: <AlignJustifyIcon size="sm" />,
};

function useDisabled(lock: Parameters<typeof useHomeState<boolean>>[0]) {
  const locked = useHomeState(lock);
  const editorMode = useEditorMode();
  return locked || editorMode === 'view';
}

function AlignmentControl() {
  const current = useEngineValue('asc_onPrAlign', args => args[0] as number | undefined, ALIGN.left);
  const disabled = useDisabled(alignLocked);
  return (
    <ToolMenu
      label={<Trans message="Alignment" />}
      disabled={disabled}
      width={280}
      trigger={ALIGN_ICONS[current ?? ALIGN.left] ?? ALIGN_ICONS[ALIGN.left]}
      nodes={[cmd('align-left'), cmd('align-center'), cmd('align-right'), cmd('align-justify')]}
    />
  );
}

function LineSpacingControl() {
  const disabled = useDisabled(lineSpaceLocked);
  return <ToolMenu label={<Trans message="Line spacing" />} disabled={disabled} width={280} trigger={<LineSpacingIcon size="sm" />} nodes={lineSpacingNodes()} />;
}

function ChangeCaseControl() {
  const disabled = useDisabled(textLocked);
  return <ToolMenu label={<Trans message="Change case" />} disabled={disabled} width={240} trigger={<TitleCaseIcon size="sm" />} nodes={CHANGE_CASE_NODES} />;
}

function PaintFormatTool() {
  const call = useEngineCall();
  const engine = useEngine();
  return (
    <span
      onDoubleClick={() => {
        void call('SetPaintFormat', 2);
        engine.store.set('asc_onPaintFormatChanged', 2);
      }}
    >
      <ToolButton id="home.paint-format" />
    </span>
  );
}

function storedParaMarks() {
  try {
    return localStorage.getItem(PARA_MARKS_KEY) === '1';
  } catch {
    return false;
  }
}

function useRestoreParaMarks() {
  const engine = useEngine();
  const ready = useHomeState(state => state.ready);
  useEffect(() => {
    if (!ready || !storedParaMarks()) return;
    void engine.client.call('put_ShowParaMarks', true);
    engine.store.set('asc_onShowParaMarks', true);
  }, [engine, ready]);
}

function ActionTools() {
  const reading = useChromeMode() !== 'full';
  return (
    <ToolGroup>
      <ForeignTool id="file.print" />
      <ToolSlide show={!reading} className="gap-2">
        <PaintFormatTool />
        <ToolButton id="clear-formatting" />
      </ToolSlide>
      <ToolSlide show={reading}>
        <OutputTool id="file.download" label={message('Download')} />
      </ToolSlide>
    </ToolGroup>
  );
}

const TEXT_GROUPS: ToolbarGroup[] = [
  {
    id: 'history',
    priority: 100,
    node: (
      <ToolGroup>
        <ToolButton id="undo" />
        <ToolButton id="redo" />
      </ToolGroup>
    ),
  },
  {id: 'actions', priority: 40, node: <ActionTools />},
  {
    id: 'zoom',
    priority: 30,
    node: (
      <ToolGroup>
        <ZoomControl />
      </ToolGroup>
    ),
  },
  {
    id: 'style',
    priority: 80,
    node: (
      <ToolGroup>
        <StyleControl />
      </ToolGroup>
    ),
  },
  {
    id: 'font',
    priority: 90,
    node: (
      <ToolGroup>
        <FontNameControl />
      </ToolGroup>
    ),
  },
  {
    id: 'size',
    priority: 85,
    node: (
      <ToolGroup>
        <FontSizeControl />
      </ToolGroup>
    ),
  },
  {
    id: 'text',
    priority: 95,
    node: (
      <ToolGroup>
        <ToolButton id="bold" />
        <ToolButton id="italic" />
        <ToolButton id="underline" />
        <ToolButton id="strikethrough" />
        <FontColorControl />
        <HighlightControl />
        <ToolButton id="home.superscript" />
        <ToolButton id="home.subscript" />
        <ChangeCaseControl />
      </ToolGroup>
    ),
  },
  {
    id: 'paragraph',
    priority: 75,
    node: (
      <ToolGroup>
        <AlignmentControl />
        <LineSpacingControl />
        <BulletsControl />
        <NumberingControl />
        <MultilevelControl />
        <ToolButton id="indent-decrease" />
        <ToolButton id="indent-increase" />
      </ToolGroup>
    ),
  },
  {
    id: 'insert',
    priority: 20,
    node: (
      <ToolGroup>
        <ForeignTool id="references.hyperlink" />
        <ToolMenu label={<Trans message="Insert image" />} width={260} trigger={<ImageIcon size="sm" />} nodes={MEDIA_IMAGE_SOURCES} />
        <ToolButton id="home.non-printing" />
      </ToolGroup>
    ),
  },
  {
    id: 'comment',
    priority: 96,
    node: (
      <ToolGroup>
        <AddCommentToolButton />
      </ToolGroup>
    ),
  },
];

const OBJECT_GROUP: ToolbarGroup = {id: 'object', priority: 98, node: <ObjectTools />};

const pick = (...ids: string[]) => TEXT_GROUPS.filter(group => ids.includes(group.id));
const insertAfter = (id: string, extra: ToolbarGroup) => TEXT_GROUPS.flatMap(group => (group.id === id ? [group, extra] : [group]));

const GROUPS_BY_KIND: Record<ObjectKind | 'text', ToolbarGroup[]> = {
  text: TEXT_GROUPS,
  image: [...pick('history', 'actions', 'zoom'), OBJECT_GROUP],
  chart: [...pick('history', 'actions', 'zoom'), OBJECT_GROUP],
  shape: [...pick('history', 'actions', 'zoom'), OBJECT_GROUP, ...pick('font', 'size', 'text', 'paragraph')],
  textart: [...pick('history', 'actions', 'zoom'), OBJECT_GROUP, ...pick('font', 'size', 'text', 'paragraph')],
  table: insertAfter('paragraph', {...OBJECT_GROUP, priority: 97}),
};

function OutputTool({id, label}: {id: string; label?: MessageDescriptor}) {
  return useCommand(id).enabled ? <ToolButton id={id} label={label} /> : null;
}

const READING_GROUPS: ToolbarGroup[] = pick('actions', 'zoom');

export function DocsToolbar() {
  useRestoreParaMarks();
  const kind = useObjectKind();
  const reading = useChromeMode() !== 'full';
  return <ResponsiveToolbar groups={reading ? READING_GROUPS : GROUPS_BY_KIND[kind ?? 'text']} mode={reading ? 'view' : 'edit'} />;
}
