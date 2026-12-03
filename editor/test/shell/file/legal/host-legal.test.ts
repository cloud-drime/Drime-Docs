import {describe, expect, it} from 'vitest';
import {groupByYear, isWebAddress, resolveLegal} from '../../../../src/shell/file/legal/host-legal';
import {MODIFICATIONS, SOURCE_URL} from '../../../../src/shell/file/legal/notices';

describe('resolveLegal', () => {
  it('uses the package defaults without host values', () => {
    expect(resolveLegal(undefined)).toEqual({sourceUrl: SOURCE_URL, modifications: MODIFICATIONS});
    expect(resolveLegal({})).toEqual({sourceUrl: SOURCE_URL, modifications: MODIFICATIONS});
  });

  it('treats an empty address or an empty list as unset', () => {
    expect(resolveLegal({sourceUrl: '  ', modifications: []})).toEqual({sourceUrl: SOURCE_URL, modifications: MODIFICATIONS});
  });

  it('uses the host values when given', () => {
    const modifications = [{year: '2027', what: 'A change of our own.', where: 'engine-host/public/look.js'}];
    expect(resolveLegal({sourceUrl: ' https://example.com/source ', modifications})).toEqual({sourceUrl: 'https://example.com/source', modifications});
  });
});

describe('groupByYear', () => {
  it('shows each year once, in the order the rows first name it', () => {
    const row = (year: string, what: string) => ({year, what, where: ''});
    const groups = groupByYear([row('2026', 'a'), row('2027', 'b'), row('2026', 'c')]);
    expect(groups.map(group => [group.year, group.rows.map(entry => entry.what)])).toEqual([
      ['2026', ['a', 'c']],
      ['2027', ['b']],
    ]);
  });

  it('puts the package list under a single year', () => {
    expect(groupByYear(MODIFICATIONS)).toHaveLength(1);
  });
});

describe('isWebAddress', () => {
  it('accepts http and https addresses only', () => {
    expect(isWebAddress('https://example.com/source')).toBe(true);
    expect(isWebAddress('HTTP://example.com')).toBe(true);
    expect(isWebAddress('javascript:alert(1)')).toBe(false);
    expect(isWebAddress('data:text/html,hi')).toBe(false);
    expect(isWebAddress('example.com/source')).toBe(false);
    expect(isWebAddress('https://example.com/a b')).toBe(false);
  });
});
