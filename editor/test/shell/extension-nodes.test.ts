import {describe, expect, it} from 'vitest';
import {cmd, sep, type MenuNode} from '../../src/commands/command';
import {withExtensionNodes} from '../../src/shell/editor-extensions';

const custom = (id: string): MenuNode => ({type: 'custom', id, render: () => null});
const ids = (nodes: MenuNode[]) => nodes.map(node => (node.type === 'separator' ? '|' : node.id));
const extension: MenuNode[] = [{type: 'submenu', id: 'assistant-menu', label: {message: 'Assistant'}, items: [cmd('assistant.ask')]}, sep];

describe('extension rows in a context menu', () => {
  it('come after the editing group in a document, never where Cut is', () => {
    const text = [custom('paraSpell-0'), sep, custom('menuParaCut'), custom('menuParaCopy'), custom('menuParaPaste'), custom('menuParaDelete'), sep, custom('menuAddCommentPara')];
    expect(ids(withExtensionNodes(text, extension))).toEqual(['paraSpell-0', '|', 'menuParaCut', 'menuParaCopy', 'menuParaPaste', 'menuParaDelete', '|', 'assistant-menu', '|', 'menuAddCommentPara']);
  });

  it('come after Cut, Copy and Paste in a spreadsheet and in a presentation', () => {
    const cells = [cmd('cells.cut'), cmd('cells.copy'), cmd('cells.paste'), sep, cmd('cells.insert')];
    expect(ids(withExtensionNodes(cells, extension))).toEqual(['cells.cut', 'cells.copy', 'cells.paste', '|', 'assistant-menu', '|', 'cells.insert']);
    const canvas = [cmd('home.cut'), cmd('home.copy'), cmd('home.paste'), cmd('home.delete')];
    expect(ids(withExtensionNodes(canvas, extension))).toEqual(['home.cut', 'home.copy', 'home.paste', 'home.delete', '|', 'assistant-menu']);
  });

  it('go last when the menu has no editing group, and change nothing without rows', () => {
    const other = [cmd('object.alt-text'), sep, cmd('object.order')];
    expect(ids(withExtensionNodes(other, extension))).toEqual(['object.alt-text', '|', 'object.order', '|', 'assistant-menu']);
    expect(withExtensionNodes(other, [])).toBe(other);
    expect(ids(withExtensionNodes([cmd('home.shortcut'), cmd('home.paste')], extension))).toEqual(['home.shortcut', 'home.paste', '|', 'assistant-menu']);
  });
});
