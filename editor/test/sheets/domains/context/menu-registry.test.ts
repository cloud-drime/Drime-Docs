import {describe, expect, it, vi} from 'vitest';
import {cmd, type MenuNode, sep} from '../../../../src/commands/command';
import {message} from '../../../../src/i18n/message';
import {hasCommand, pick, resolveNodes} from '../../../../src/sheets/domains/context/menu-registry';

const menus = vi.hoisted(() => {
  const values = {type: 'submenu', id: 'cells.paste-values', label: {message: 'Paste values'}, items: [{type: 'command', id: 'cells.paste'}]};
  const special = {type: 'submenu', id: 'cells.paste-special', label: {message: 'Paste special'}, items: [values]};
  const shadowed = {type: 'submenu', id: 'cells.paste-special', label: {message: 'Shadowed'}, items: []};
  const filter = {type: 'submenu', id: 'data.filter', label: {message: 'Filter'}, items: []};
  return {values, special, shadowed, filter};
});

vi.mock('../../../../src/sheets/domains/index', () => {
  const command = (id: string) => ({id, label: {message: id}, run: () => undefined});
  return {
    SHEETS_DOMAINS: [
      {commands: [command('cells.copy'), command('cells.cut'), command('cells.paste')], subscriptions: [], menus: {edit: [{type: 'command', id: 'cells.copy'}, menus.special]}},
      {commands: [command('data.filter')], subscriptions: [], menus: {data: [menus.shadowed, menus.filter]}},
      {commands: [command('view.zoom')], subscriptions: []},
    ],
  };
});

describe('hasCommand', () => {
  it('knows the commands every domain registers', () => {
    expect(['cells.copy', 'data.filter', 'view.zoom'].every(hasCommand)).toBe(true);
  });

  it('does not know a submenu or an unknown id', () => {
    expect(hasCommand('cells.paste-special')).toBe(false);
    expect(hasCommand('missing')).toBe(false);
  });
});

describe('pick', () => {
  it('returns the first candidate that resolves', () => {
    expect(pick(['missing', 'cells.cut', 'cells.copy'])).toEqual([cmd('cells.cut')]);
  });

  it('returns nothing when no candidate resolves', () => {
    expect(pick(['missing', 'also.missing'])).toEqual([]);
    expect(pick([])).toEqual([]);
  });

  it('returns the first submenu the domain menus declare under an id', () => {
    expect(pick(['cells.paste-special'])[0]).toBe(menus.special);
  });

  it('finds a submenu nested in another', () => {
    expect(pick(['cells.paste-values'])[0]).toBe(menus.values);
  });

  it('prefers a submenu to a command of the same id', () => {
    expect(pick(['data.filter'])[0]).toBe(menus.filter);
  });

  it('gives a command the label and icon it is asked for', () => {
    const icon = {kind: 'icon'} as never;
    expect(pick(['cells.copy'], {label: message('Copy cells'), icon})).toEqual([cmd('cells.copy', {label: message('Copy cells'), icon})]);
  });

  it('gives a submenu the label it is asked for without changing the declared one', () => {
    const [node] = pick(['cells.paste-special'], {label: message('Paste as')});
    expect(node).toEqual({...menus.special, label: {message: 'Paste as'}});
    expect(menus.special.label).toEqual({message: 'Paste special'});
  });
});

describe('resolveNodes', () => {
  it('resolves ids to nodes and bars to separators', () => {
    expect(resolveNodes(['cells.copy', '|', 'cells.paste-special'])).toEqual([cmd('cells.copy'), sep, menus.special as MenuNode]);
  });

  it('drops unknown ids and the separators they leave behind', () => {
    expect(resolveNodes(['|', 'cells.copy', '|', 'missing', '|', 'cells.cut', '|'])).toEqual([cmd('cells.copy'), sep, cmd('cells.cut')]);
  });

  it('resolves nothing to an empty menu', () => {
    expect(resolveNodes(['missing', '|'])).toEqual([]);
  });
});
