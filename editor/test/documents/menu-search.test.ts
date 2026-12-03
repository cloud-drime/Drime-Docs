import {describe, expect, it} from 'vitest';
import type {MenuNode} from '../../src/commands/command';
import {DOCS_MENUS} from '../../src/documents/docs-menus';
import {TEXT_COMMANDS} from '../../src/documents/commands/text-commands';
import {DOCS_DOMAINS} from '../../src/documents/domains';
import {matchingEntries, searchWords} from '../../src/documents/menu-search';

const SWITCH: MenuNode = {type: 'command', id: 'assistant.switch', label: {message: 'AI assistant'}};

const labels = new Map([...TEXT_COMMANDS, ...DOCS_DOMAINS.flatMap(domain => domain.commands)].map(command => [command.id, command.label.message]));

function entries(nodes: MenuNode[], path: string[], out: {id: string; text: string; words: string[]}[]) {
  nodes.forEach(node => {
    if (node.type === 'submenu') entries(node.items, [...path, node.label.message], out);
    else if (node.type === 'command') {
      const label = node.label?.message ?? labels.get(node.id);
      if (!label) return;
      const text = [label, ...path].join(' ').toLowerCase();
      out.push({id: node.id, text, words: searchWords(text)});
    }
  });
  return out;
}

describe('the menu search', () => {
  const withSwitch = DOCS_MENUS.map(menu => (menu.id === 'tools' ? {...menu, items: [...menu.items, SWITCH]} : menu));
  const all = withSwitch.flatMap(menu => entries(menu.items, [menu.label.message], []));

  it('finds the assistant switch first for "AI", ahead of labels that merely contain those letters', () => {
    expect(all.filter(item => item.text.includes('ai')).length).toBeGreaterThan(1);
    expect(matchingEntries(all, 'AI')[0].id).toBe('assistant.switch');
    expect(matchingEntries(all, 'ai assistant').map(item => item.id)).toEqual(['assistant.switch']);
  });

  it('still finds a label by any part of a word, after the word starts', () => {
    const found = matchingEntries(all, 'lign').map(item => item.id);
    expect(found.length).toBeGreaterThan(0);
    expect(matchingEntries(all, '')).toEqual([]);
  });
});
