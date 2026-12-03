import {describe, expect, it} from 'vitest';
import {SHORTCUT_BINDINGS} from '../../../../src/sheets/domains/file/shortcut-bindings.generated';
import {SHEETS_SHORTCUT_GROUPS} from '../../../../src/sheets/domains/file/shortcut-table';

const actions = SHEETS_SHORTCUT_GROUPS.flatMap(group => group.rows.map(([action]) => action));

describe('spreadsheet shortcut table', () => {
  it('lists only actions that have a default binding', () => {
    expect(actions.filter(action => !SHORTCUT_BINDINGS[action]?.length)).toEqual([]);
  });

  it('lists each action once', () => {
    expect(actions.filter((action, index) => actions.indexOf(action) !== index)).toEqual([]);
  });

  it('has no empty group', () => {
    expect(SHEETS_SHORTCUT_GROUPS.filter(group => !group.rows.length)).toEqual([]);
  });
});
