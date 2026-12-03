import React, {useEffect, useState} from 'react';
import {message, MessageDescriptor, Trans} from '../../../i18n';
import {ToolButton, ToolMenu} from '../../../shell/toolbar/toolbar-kit';
import {useEngine} from '../../../engine/engine-context';
import {cmd, MenuNode} from '../../../commands/command';
import {OptionRow} from '../../../shell/menus/option-row';
import {deferred} from '../../../shell/deferred';
import {listLocked, requestPreview, useHomeState} from './home-state';
import {ListLevelIcon, MultilevelListIcon} from '@drime-docs/icons';
import {useEditorMode} from '../../../commands/command-context';

export type ListKind = 0 | 1 | 2;

export const REMOVE_LIST = '{"Type":"remove"}';

export const GRID_COLUMNS = 3;
export const CARD_WIDTH = 84;
export const CARD_HEIGHT = 68;
export const GRID_GAP = 6;
const LIST_GRID_WIDTH = GRID_COLUMNS * CARD_WIDTH + (GRID_COLUMNS - 1) * GRID_GAP + 12;

const RECENT_KEYS: Record<ListKind, string> = {0: 'de-recent-bullets', 1: 'de-recent-numbering', 2: 'de-recent-multilevels'};
const RECENT_COUNT = 6;

export function readRecent(kind: ListKind): string[] {
  try {
    return (JSON.parse(localStorage.getItem(RECENT_KEYS[kind]) ?? '[]') as string[]).slice(0, RECENT_COUNT);
  } catch {
    return [];
  }
}

export function pushRecent(kind: ListKind, info: string) {
  if (info === REMOVE_LIST) return;
  const next = [info, ...readRecent(kind).filter(item => item !== info)].slice(0, RECENT_COUNT);
  try {
    localStorage.setItem(RECENT_KEYS[kind], JSON.stringify(next));
  } catch {}
}

export const ListPresets = deferred(
  () => import('./list-gallery').then(module => module.ListPresets),
  () => <div style={{height: GRID_COLUMNS * CARD_HEIGHT + (GRID_COLUMNS - 1) * GRID_GAP}} />,
);

function ListLevelRows({close}: {close: () => void}) {
  const engine = useEngine();
  const level = useHomeState(state => state.listLevel);
  const [images, setImages] = useState<(string | null)[]>([]);
  useEffect(() => {
    void requestPreview(engine, 'homeRenderLevelPreviews').then(setImages);
  }, [engine]);
  return (
    <div>
      {Array.from({length: 9}, (_, index) => (
        <OptionRow
          key={index}
          label={images[index] ? <img src={images[index]!} alt={String(index + 1)} className="h-[22px] w-[160px] select-none dark:invert" draggable={false} /> : <span className="h-[22px]">{index + 1}</span>}
          checked={level === index}
          onSelect={() => {
            close();
            void engine.client.call('asc_SetNumberingLvl', index);
          }}
        />
      ))}
    </div>
  );
}

function useLevelEnabled(kind: ListKind) {
  const locked = useHomeState(listLocked);
  const bullets = useHomeState(state => state.bulletsPressed);
  const numbers = useHomeState(state => state.numbersPressed);
  const inList = useHomeState(state => state.inList);
  if (locked) return false;
  if (kind === 0) return bullets;
  if (kind === 1) return numbers;
  return inList;
}

export function listMenuNodes(kind: ListKind): MenuNode[] {
  return [
    {type: 'custom', id: `home-list-presets-${kind}`, render: close => <ListPresets kind={kind} close={close} />},
    {type: 'separator'},
    {
      type: 'submenu',
      id: `home-list-level-${kind}`,
      label: message('Change list level'),
      icon: <ListLevelIcon size="sm" />,
      useEnabled: () => useLevelEnabled(kind),
      items: [{type: 'custom', id: `home-list-level-rows-${kind}`, render: close => <ListLevelRows close={close} />}],
    },
    cmd(`home.list-settings-${kind}`),
  ];
}

function ListMenu({kind, label, children}: {kind: ListKind; label: MessageDescriptor; children?: React.ReactNode}) {
  const locked = useHomeState(listLocked);
  const editorMode = useEditorMode();
  const disabled = locked || editorMode === 'view';
  return (
    <ToolMenu
      label={<Trans {...label} />}
      width={LIST_GRID_WIDTH}
      disabled={disabled}
      triggerClassName={children ? undefined : '!min-w-[14px] !px-0'}
      trigger={children ?? null}
      nodes={listMenuNodes(kind)}
    />
  );
}

export function BulletsControl() {
  return (
    <div className="flex items-center">
      <ToolButton id="home.bullets" />
      <ListMenu kind={0} label={message('Bullets')} />
    </div>
  );
}

export function NumberingControl() {
  return (
    <div className="flex items-center">
      <ToolButton id="home.numbering" />
      <ListMenu kind={1} label={message('Numbering')} />
    </div>
  );
}

export function MultilevelControl() {
  return (
    <ListMenu kind={2} label={message('Multilevel list')}>
      <MultilevelListIcon size="sm" />
    </ListMenu>
  );
}

