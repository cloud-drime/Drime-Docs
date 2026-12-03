import {describe, expect, it} from 'vitest';
import {SHORTCUT_BINDINGS} from '../../../../src/documents/domains/file/shortcut-bindings.generated';
import {SHORTCUT_GROUPS} from '../../../../src/documents/domains/file/shortcut-table';

const actions = SHORTCUT_GROUPS.flatMap(group => group.rows.map(([action]) => action));

describe('document shortcut table', () => {
  it('lists only actions that have a default binding', () => {
    expect(actions.filter(action => !SHORTCUT_BINDINGS[action]?.length)).toEqual([]);
  });

  it('lists each action once', () => {
    expect(actions.filter((action, index) => actions.indexOf(action) !== index)).toEqual([]);
  });

  it('has no empty group', () => {
    expect(SHORTCUT_GROUPS.filter(group => !group.rows.length)).toEqual([]);
  });
});
