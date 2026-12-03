import {describe, expect, it, vi} from 'vitest';
import {cmd, type MenuNode, sep} from '../../src/commands/command';
import {arrange, nodeId, tidy} from '../../src/commands/menu-layout';
import {message} from '../../src/i18n/message';

interface Group {
  group: string;
  items: (string | Group)[];
}

const copy = cmd('copy');
const cut = cmd('cut');
const paste = cmd('paste');
const copyAgain = cmd('copy', {label: message('Copy again')});
const more: MenuNode = {type: 'submenu', id: 'more', label: message('More'), items: []};
const picker: MenuNode = {type: 'custom', id: 'picker', render: () => null};

const group = (id: string, items: (string | Group)[]): Group => ({group: id, items});

function submenu(slot: Group, place: (slots: readonly (string | Group)[]) => MenuNode[]): MenuNode[] {
  const items = tidy(place(slot.items));
  return items.length ? [{type: 'submenu', id: slot.group, label: message(slot.group), items}] : [];
}

describe('nodeId', () => {
  it('returns the id of a command, a submenu and a custom row', () => {
    expect([copy, more, picker].map(nodeId)).toEqual(['copy', 'more', 'picker']);
  });

  it('returns null for a separator', () => {
    expect(nodeId(sep)).toBeNull();
  });
});

describe('tidy', () => {
  it('keeps a separator between two items', () => {
    expect(tidy([copy, sep, cut])).toEqual([copy, sep, cut]);
  });

  it('drops a separator that starts the list', () => {
    expect(tidy([sep, copy])).toEqual([copy]);
  });

  it('drops a separator that ends the list', () => {
    expect(tidy([copy, sep])).toEqual([copy]);
  });

  it('collapses a run of separators into one', () => {
    expect(tidy([copy, sep, sep, sep, cut])).toEqual([copy, sep, cut]);
  });

  it('drops runs of separators at both ends', () => {
    expect(tidy([sep, sep, copy, sep, sep])).toEqual([copy]);
  });

  it('empties a list made only of separators', () => {
    expect(tidy([sep, sep])).toEqual([]);
  });

  it('returns an empty list for an empty list', () => {
    expect(tidy([])).toEqual([]);
  });

  it('keeps the nodes it is given', () => {
    const [first, , second] = tidy([sep, more, sep, picker]);
    expect(first).toBe(more);
    expect(second).toBe(picker);
  });

  it('leaves its input untouched', () => {
    const input = [sep, copy, sep];
    tidy(input);
    expect(input).toEqual([sep, copy, sep]);
  });
});

describe('arrange', () => {
  it('returns the pool itself without a layout', () => {
    const pool = [copy, sep, cut];
    expect(arrange(undefined, pool)).toBe(pool);
  });

  it('places the nodes in layout order', () => {
    expect(arrange(['paste', 'copy', 'cut'], [copy, cut, paste])).toEqual([paste, copy, cut]);
  });

  it('places the nodes of the pool, not copies of them', () => {
    expect(arrange(['cut'], [cut])[0]).toBe(cut);
  });

  it('places a separator for each separator slot', () => {
    expect(arrange(['copy', '|', 'cut'], [copy, cut])).toEqual([copy, sep, cut]);
  });

  it('skips ids the pool does not hold', () => {
    expect(arrange(['copy', 'missing', 'cut'], [copy, cut])).toEqual([copy, cut]);
  });

  it('leaves the separators around skipped ids for tidy to collapse', () => {
    const arranged = arrange(['copy', '|', 'missing', '|', 'cut'], [copy, cut]);
    expect(arranged).toEqual([copy, sep, sep, cut]);
    expect(tidy(arranged)).toEqual([copy, sep, cut]);
  });

  it('appends the nodes the layout does not name after a separator, in pool order', () => {
    expect(arrange(['paste'], [copy, cut, paste])).toEqual([paste, sep, copy, cut]);
  });

  it('adds no separator when the layout names every node', () => {
    expect(arrange(['cut', 'copy'], [copy, cut])).toEqual([cut, copy]);
  });

  it('leaves the separators of the pool out of the leftovers', () => {
    expect(arrange(['paste'], [copy, sep, cut, sep, paste])).toEqual([paste, sep, copy, cut]);
  });

  it('separates the leftovers even when the layout places nothing', () => {
    expect(arrange(['missing'], [copy])).toEqual([sep, copy]);
  });

  it('places the first node of an id the pool repeats and drops the others', () => {
    const arranged = arrange(['copy'], [copy, copyAgain]);
    expect(arranged).toHaveLength(1);
    expect(arranged[0]).toBe(copy);
  });

  it('keeps every node of a repeated id the layout does not name', () => {
    expect(arrange(['paste'], [copy, copyAgain, paste])).toEqual([paste, sep, copy, copyAgain]);
  });

  it('places a node at every slot that names it', () => {
    expect(arrange(['copy', '|', 'copy'], [copy])).toEqual([copy, sep, copy]);
  });
});

describe('arrange with an expander', () => {
  it('hands every slot that is not an id to the expander', () => {
    const slot = group('tools', []);
    const expand = vi.fn(() => [picker]);
    expect(arrange(['copy', slot], [copy], expand)).toEqual([copy, picker]);
    expect(expand).toHaveBeenCalledWith(slot, expect.any(Function));
  });

  it('lets the expander place the ids of a slot from the pool', () => {
    expect(arrange(['copy', group('edit', ['cut', 'paste'])], [copy, cut, paste], submenu)).toEqual([
      copy,
      {type: 'submenu', id: 'edit', label: message('edit'), items: [cut, paste]},
    ]);
  });

  it('keeps the nodes an expander places out of the leftovers', () => {
    expect(arrange([group('edit', ['cut'])], [copy, cut], submenu)).toEqual([
      {type: 'submenu', id: 'edit', label: message('edit'), items: [cut]},
      sep,
      copy,
    ]);
  });

  it('resolves separators and unknown ids for the expander', () => {
    expect(arrange([group('edit', ['cut', '|', 'missing'])], [cut], (slot, place) => place(slot.items))).toEqual([cut, sep]);
  });

  it('lets the expander place nested slots', () => {
    const nested = group('outer', ['copy', group('inner', ['cut'])]);
    expect(arrange([nested], [copy, cut], (slot, place) => place(slot.items))).toEqual([copy, cut]);
  });

  it('drops a slot the expander returns nothing for', () => {
    expect(arrange(['copy', group('empty', ['missing'])], [copy], submenu)).toEqual([copy]);
  });

  it('does not count a node placed by the expander as placing the pool node of the same id', () => {
    expect(arrange<MenuNode>(['copy', paste], [copy, paste], slot => [slot])).toEqual([copy, paste, sep, paste]);
  });
});
