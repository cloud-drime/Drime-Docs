import {describe, expect, it} from 'vitest';
import type {MenuNode} from '../../src/commands/command';
import {DOCS_MENUS, DOCS_READER_MENUS, DOCS_VIEW_MENUS} from '../../src/documents/docs-menus';
import type {OfficeMenu} from '../../src/shell/menus/office-menubar';

const top = (menus: OfficeMenu[], id: string) => menus.find(menu => menu.id === id)?.items.flatMap(node => (node.type === 'separator' ? [] : [node.id])) ?? [];

function allIds(nodes: MenuNode[]): string[] {
  return nodes.flatMap(node => (node.type === 'separator' ? [] : node.type === 'submenu' ? [node.id, ...allIds(node.items)] : [node.id]));
}

const everywhere = (menus: OfficeMenu[]) => menus.flatMap(menu => allIds(menu.items));

describe('document menus', () => {
  it('follow the menu bar order with review merged into the other menus', () => {
    const ids = DOCS_MENUS.map(menu => menu.id);
    expect(ids).toEqual(['file', 'edit', 'view', 'insert', 'format', 'tools', 'extensions', 'help']);
    expect(ids).not.toContain('review');
  });

  it('put each review feature where it belongs', () => {
    expect(top(DOCS_MENUS, 'view').slice(0, 2)).toEqual(['view.mode', 'review.comments-menu']);
    expect(top(DOCS_MENUS, 'insert').at(-1)).toBe('review.add-comment');
    expect(top(DOCS_MENUS, 'tools')).toEqual(expect.arrayContaining(['review.changes-menu', 'review.compare-menu', 'tools.track-changes']));
  });

  it('group symbols and page elements in submenus', () => {
    const insert = DOCS_MENUS.find(menu => menu.id === 'insert')!.items;
    const symbols = insert.find(node => node.type === 'submenu' && node.id === 'insert.symbols');
    const elements = insert.find(node => node.type === 'submenu' && node.id === 'insert.page-elements');
    expect(symbols && allIds([symbols])).toEqual(expect.arrayContaining(['media.insert-symbol', 'media.equation']));
    expect(elements && allIds([elements])).toEqual(expect.arrayContaining(['layout.headers-footers', 'layout.page-numbers', 'references.menu-notes', 'layout.watermarks']));
  });

  it('keep page setup in the file menu', () => {
    const file = DOCS_MENUS.find(menu => menu.id === 'file')!.items;
    const setup = file.find(node => node.type === 'submenu' && node.id === 'file.page-setup');
    expect(setup && allIds([setup])).toEqual(expect.arrayContaining(['layout.orientation', 'layout.size', 'layout.margins']));
  });

  it('place every top-level node once', () => {
    DOCS_MENUS.forEach(menu => {
      const ids = top(DOCS_MENUS, menu.id);
      expect(new Set(ids).size).toBe(ids.length);
    });
  });

  it('never start, end or double a separator', () => {
    const check = (nodes: MenuNode[]) => {
      expect(nodes[0]?.type).not.toBe('separator');
      expect(nodes.at(-1)?.type).not.toBe('separator');
      nodes.forEach((node, index) => {
        if (node.type === 'separator') expect(nodes[index + 1]?.type).not.toBe('separator');
        if (node.type === 'submenu') check(node.items);
      });
    };
    [...DOCS_MENUS, ...DOCS_VIEW_MENUS, ...DOCS_READER_MENUS].forEach(menu => check(menu.items));
  });

  it('show reading menus without editing or reviewing entries', () => {
    expect(DOCS_VIEW_MENUS.map(menu => menu.id)).toEqual(['file', 'edit', 'view', 'tools', 'help']);
    expect(everywhere(DOCS_MENUS)).toEqual(expect.arrayContaining(['emoji.insert', 'view.full-screen']));
    [DOCS_MENUS, DOCS_VIEW_MENUS, DOCS_READER_MENUS].forEach(menus => expect(top(menus, 'help')[0]).toBe('help.search-menus'));
    const reading = everywhere(DOCS_VIEW_MENUS);
    ['review.accept-all', 'review.compare', 'review.add-comment', 'review.track-me-row', 'file.page-setup', 'view.replace', 'undo'].forEach(id => expect(reading).not.toContain(id));
    expect(reading).toEqual(expect.arrayContaining(['view.mode', 'review.comments-panel', 'view.word-count', 'view.find']));
    expect(everywhere(DOCS_READER_MENUS)).not.toContain('view.mode');
  });
});
