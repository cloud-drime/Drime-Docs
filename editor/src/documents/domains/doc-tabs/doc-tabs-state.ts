import {useEngineValue} from '../../../engine/engine-context';
import {message, type MessageDescriptor} from '../../../i18n';

type TextWidth = 'narrow' | 'medium' | 'wide';

interface PagelessState {
  available: boolean;
  pageless: boolean;
  width: TextWidth;
}

export interface DocTab {
  id: string | null;
  level: number;
  title: string | null;
  emoji: string | null;
  index: number;
}

interface DocTabsState {
  available: boolean;
  pageless: boolean;
  tabs: DocTab[];
  active: string | null;
  collapsed: number[];
}

export const TEXT_WIDTHS: {width: TextWidth; label: MessageDescriptor}[] = [
  {width: 'narrow', label: message('Narrow text')},
  {width: 'medium', label: message('Medium text')},
  {width: 'wide', label: message('Wide text')},
];

const NO_PAGELESS: PagelessState = {available: false, pageless: false, width: 'narrow'};
const NO_TABS: DocTabsState = {available: false, pageless: false, tabs: [], active: null, collapsed: []};

export function usePageless(): PagelessState {
  return useEngineValue('docs:pageless', args => ({...NO_PAGELESS, ...(args[0] as Partial<PagelessState>)}), NO_PAGELESS);
}

export function useDocTabs(): DocTabsState {
  return useEngineValue('docs:tabs', args => ({...NO_TABS, ...(args[0] as Partial<DocTabsState>)}), NO_TABS);
}

export function tabLabel(tab: DocTab, position: number): MessageDescriptor | string {
  return tab.title?.trim() ? tab.title : message('Tab :number', {values: {number: position + 1}});
}

export function hasChildren(tabs: DocTab[], position: number): boolean {
  return position + 1 < tabs.length && tabs[position + 1].level > tabs[position].level;
}
