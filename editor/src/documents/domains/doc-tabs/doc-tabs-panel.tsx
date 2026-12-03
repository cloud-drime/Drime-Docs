import {useMemo, useState} from 'react';
import clsx from 'clsx';
import {ChevronDownIcon, DocumentIcon, MoreVertIcon, PlusIcon, SettingsIcon} from '@drime-docs/icons';
import {message, Trans, useTrans} from '../../../i18n';
import {ChromeIconButton} from '../../../shell/chrome-icon-button';
import {ActionItem, ActionMenuButton} from '../../../shell/menus/action-menu';
import {useCommandRunner, useEditorMode} from '../../../commands/command-context';
import {useEngine} from '../../../engine/engine-context';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {PanelFrame} from '../../../shell/panels/panel-frame';
import {ConfirmationDialog, toast} from '../../../ui';
import {usePanelPresence} from '../view/view-state';
import {DocTab, hasChildren, tabLabel, useDocTabs} from './doc-tabs-state';
import {RenameTabDialog, TabEmojiDialog} from './tab-dialogs';
import {collapsedForLevel, copyTabLink, expandedLevel, FontSize, LEVELS, OutlinePreferences, TabOutline, useTabOutline} from './tab-outline';

const PREFERENCES_KEY = 'docs.outline';

function readPreferences(): OutlinePreferences {
  try {
    return {wrap: true, fontSize: 'medium', ...JSON.parse(localStorage.getItem(PREFERENCES_KEY) ?? '{}')};
  } catch {
    return {wrap: true, fontSize: 'medium'};
  }
}

const IMPLICIT: DocTab = {id: null, level: 1, title: null, emoji: null, index: -1};

function visibleTabs(tabs: DocTab[], folded: Set<string | null>): {tab: DocTab; position: number}[] {
  const rows: {tab: DocTab; position: number}[] = [];
  let hiddenBelow = Infinity;
  tabs.forEach((tab, position) => {
    if (tab.level > hiddenBelow) return;
    hiddenBelow = Infinity;
    rows.push({tab, position});
    if (folded.has(tab.id) && hasChildren(tabs, position)) hiddenBelow = tab.level;
  });
  return rows;
}

export function DocTabsPanel() {
  const engine = useEngine();
  const {trans} = useTrans();
  const runCommand = useCommandRunner();
  const editing = useEditorMode() === 'edit';
  usePanelPresence('navigation');
  const state = useDocTabs();
  const tabs = state.tabs.length ? state.tabs : [IMPLICIT];
  const active = state.tabs.length ? state.active : null;
  const outline = useTabOutline(active, state.tabs.length);
  const [folded, setFolded] = useState<Set<string | null>>(() => new Set());
  const [collapsed, setCollapsed] = useState<Set<number>>(() => new Set());
  const [preferences, setPreferences] = useState(readPreferences);
  const rows = useMemo(() => visibleTabs(tabs, folded), [tabs, folded]);
  const currentLevel = useMemo(() => expandedLevel(outline.items, collapsed), [outline.items, collapsed]);

  const host = <T,>(name: string, ...args: unknown[]) => engine.client.host<T>(name, ...args).catch(error => {
    console.error(error);
    return null;
  });

  const tabName = (tab: DocTab, position: number) => {
    const label = tabLabel(tab, position);
    return typeof label === 'string' ? label : trans(label);
  };

  const nextName = () => trans(message('Tab :number', {values: {number: tabs.length + 1}}));
  const firstName = () => trans(message('Tab :number', {values: {number: 1}}));

  const addTab = (parent?: string | null) => {
    void host('docTabsAdd', {parent: parent ?? null, title: parent ? trans(message('Subtab')) : nextName(), firstTitle: firstName()}).then(() => engine.focus());
  };

  const select = (tab: DocTab) => {
    if (!state.tabs.length) return;
    void host('docTabsSelect', tab.id).then(() => engine.focus());
  };

  const rename = async (tab: DocTab, position: number) => {
    const next = await openEngineDialog<{initial: string}, string>(engine, RenameTabDialog, {initial: tabName(tab, position)});
    if (!next) return;
    if (!state.tabs.length) {
      await host('docTabsAdd', {title: nextName(), firstTitle: next});
      return;
    }
    await host('docTabsRename', tab.id, next);
  };

  const chooseEmoji = async (tab: DocTab) => {
    const emoji = await openEngineDialog<{current: string | null}, string>(engine, TabEmojiDialog, {current: tab.emoji});
    if (emoji === undefined) return;
    await host('docTabsEmoji', tab.id, emoji || null);
  };

  const remove = async (tab: DocTab, position: number) => {
    const confirmed = await openEngineDialog(engine, ConfirmationDialog, {
      title: <Trans message="Delete tab?" />,
      body: <Trans message="“:name” and its subtabs will be deleted, with everything they contain." values={{name: tabName(tab, position)}} />,
      confirm: <Trans message="Delete" />,
    });
    if (confirmed) await host('docTabsDelete', tab.id);
  };

  const tabItems = (tab: DocTab): ActionItem[] => {
    const real = state.tabs.length > 0 && !!tab.id;
    const items: ActionItem[] = [];
    if (editing) {
      if (real && tab.level < 3) items.push({key: 'subtab', label: message('Add subtab')});
      items.push({key: 'rename', label: message('Rename'), dividerBefore: items.length > 0});
      if (real) {
        items.push({key: 'emoji', label: message('Choose emoji')}, {key: 'duplicate', label: message('Duplicate')});
        const moves: ActionItem[] = [
          {key: 'move:up', label: message('Move up')},
          {key: 'move:down', label: message('Move down')},
        ];
        if (tab.level < 3) moves.push({key: 'move:in', label: message('Make subtab')});
        if (tab.level > 1) moves.push({key: 'move:out', label: message('Move out of parent')});
        items.push({key: 'move', label: message('Move'), submenu: moves});
      }
    }
    if (real) items.push({key: 'link', label: message('Copy link'), dividerBefore: editing});
    if (editing && real && state.tabs.length > 1) items.push({key: 'delete', label: message('Delete'), dividerBefore: true});
    return items;
  };

  const onTabMenu = (tab: DocTab, position: number, key: string) => {
    if (key === 'subtab') addTab(tab.id);
    else if (key === 'rename') void rename(tab, position);
    else if (key === 'emoji') void chooseEmoji(tab);
    else if (key === 'duplicate') void host('docTabsDuplicate', tab.id, trans(message('Copy of :name', {values: {name: tabName(tab, position)}})));
    else if (key.startsWith('move:')) void host<boolean>('docTabsMove', tab.id, key.slice(5)).then(moved => moved === false && toast(message('This tab cannot move further.')));
    else if (key === 'link' && tab.id) void copyTabLink(tab.id);
    else if (key === 'delete') void remove(tab, position);
  };

  const updatePreferences = (patch: Partial<OutlinePreferences>) => {
    const next = {...preferences, ...patch};
    setPreferences(next);
    try {
      localStorage.setItem(PREFERENCES_KEY, JSON.stringify(next));
    } catch {}
  };

  const settingsItems: ActionItem[] = [
    {key: 'expand', label: message('Expand all')},
    {key: 'collapse', label: message('Collapse all')},
    {key: 'level', label: message('Expand to level'), submenu: LEVELS.map(level => ({key: `level:${level}`, label: message('Level :number', {values: {number: level}}), checked: level === currentLevel}))},
    ...(state.pageless
      ? [
          {key: 'doc-collapse', label: message('Collapse all headings in the document'), dividerBefore: true},
          {key: 'doc-expand', label: message('Expand all headings in the document')},
        ]
      : []),
    {
      key: 'font',
      label: message('Font size'),
      dividerBefore: true,
      submenu: [
        {key: 'font:small', label: message('Small'), checked: preferences.fontSize === 'small'},
        {key: 'font:medium', label: message('Medium'), checked: preferences.fontSize === 'medium'},
        {key: 'font:large', label: message('Large'), checked: preferences.fontSize === 'large'},
      ],
    },
    {key: 'wrap', label: message('Wrap long headings'), checked: preferences.wrap, dividerBefore: true},
  ];

  const onSettings = (key: string) => {
    if (key === 'expand') setCollapsed(new Set());
    else if (key === 'collapse') setCollapsed(new Set(outline.items.filter(item => item.hasSubItems).map(item => item.index)));
    else if (key.startsWith('level:')) setCollapsed(collapsedForLevel(outline.items, Number(key.slice(6)) - 1));
    else if (key === 'doc-collapse') void host('collapseAll', true);
    else if (key === 'doc-expand') void host('collapseAll', false);
    else if (key === 'wrap') updatePreferences({wrap: !preferences.wrap});
    else if (key.startsWith('font:')) updatePreferences({fontSize: key.slice(5) as FontSize});
  };

  const toggleOutline = (index: number) =>
    setCollapsed(current => {
      const next = new Set(current);
      if (!next.delete(index)) next.add(index);
      return next;
    });

  const toggleFold = (id: string | null) =>
    setFolded(current => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <PanelFrame
      title={<Trans message="Document tabs" />}
      onClose={() => runCommand('doc-tabs.panel')}
      actions={
        <>
          {editing && (
            <ChromeIconButton size="xs" label={<Trans message="Add tab" />} ariaLabel={trans(message('Add tab'))} data-command="doc-tabs.insert" onClick={() => addTab()}>
              <PlusIcon size={18} />
            </ChromeIconButton>
          )}
          <ActionMenuButton items={settingsItems} onSelect={onSettings}>
            <ChromeIconButton size="xs" label={<Trans message="Outline settings" />} ariaLabel={trans(message('Outline settings'))}>
              <SettingsIcon size={18} />
            </ChromeIconButton>
          </ActionMenuButton>
        </>
      }
    >
      <div role="tree" aria-label={trans(message('Document tabs'))} className="docs-scrollbar flex min-h-0 flex-auto flex-col gap-[2px] overflow-y-auto px-10 pb-16 pt-10">
        {rows.map(({tab, position}) => {
          const isActive = state.tabs.length ? tab.id === active : true;
          const parent = hasChildren(tabs, position);
          const name = tabName(tab, position);
          return (
            <div key={tab.id ?? `implicit-${position}`}>
              <div
                role="treeitem"
                aria-level={tab.level}
                aria-selected={isActive}
                aria-expanded={parent ? !folded.has(tab.id) : undefined}
                className={clsx('group flex min-h-[40px] items-center gap-2 rounded-[10px] pr-4', isActive ? 'bg-selected' : 'hover:bg-hover')}
                style={{paddingLeft: 4 + (tab.level - 1) * 16}}
              >
                {parent ? (
                  <button
                    type="button"
                    aria-label={trans(folded.has(tab.id) ? message('Expand') : message('Collapse'))}
                    className="flex h-32 w-[22px] flex-shrink-0 items-center justify-center rounded-md text-muted hover:text-main"
                    onClick={() => toggleFold(tab.id)}
                  >
                    <ChevronDownIcon size="xs" className={clsx('transition-transform', folded.has(tab.id) && '-rotate-90')} />
                  </button>
                ) : (
                  <span className="w-[22px] flex-shrink-0" />
                )}
                <button
                  type="button"
                  className="flex min-h-[40px] min-w-0 flex-auto items-center gap-10 pr-4 text-left text-sm"
                  onClick={() => select(tab)}
                  onDoubleClick={() => editing && void rename(tab, position)}
                >
                  <span aria-hidden className="flex w-20 flex-shrink-0 items-center justify-center text-muted">
                    {tab.emoji ? <span className="text-base leading-none">{tab.emoji}</span> : <DocumentIcon size="sm" />}
                  </span>
                  <span className={clsx('min-w-0 truncate', isActive ? 'font-medium text-main' : 'text-main')}>{name}</span>
                </button>
                <ActionMenuButton items={tabItems(tab)} onSelect={key => onTabMenu(tab, position, key)}>
                  <ChromeIconButton
                    size="xs"
                    className={clsx('flex-shrink-0', !isActive && 'opacity-0 focus-visible:opacity-100 group-hover:opacity-100')}
                    label={<Trans message="Tab options" />}
                    ariaLabel={trans(message('Tab options'))}
                  >
                    <MoreVertIcon size={18} />
                  </ChromeIconButton>
                </ActionMenuButton>
              </div>
              {isActive && (
                <TabOutline
                  outline={outline}
                  collapsed={collapsed}
                  preferences={preferences}
                  onToggle={toggleOutline}
                  onExpandAll={() => setCollapsed(new Set())}
                  onCollapseAll={() => setCollapsed(new Set(outline.items.filter(item => item.hasSubItems).map(item => item.index)))}
                  onLevel={level => setCollapsed(collapsedForLevel(outline.items, level - 1))}
                />
              )}
            </div>
          );
        })}
      </div>
    </PanelFrame>
  );
}
