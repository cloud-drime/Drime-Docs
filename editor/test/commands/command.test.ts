import {describe, expect, it} from 'vitest';
import {cmd, sep} from '../../src/commands/command';
import {message} from '../../src/i18n/message';

describe('cmd', () => {
  it('builds a command node from an id', () => {
    expect(cmd('file.save')).toEqual({type: 'command', id: 'file.save'});
  });

  it('carries the value, label and icon of the menu row', () => {
    const icon = {kind: 'icon'} as never;
    expect(cmd('format.size', {value: 12, label: message('Twelve'), icon})).toEqual({
      type: 'command',
      id: 'format.size',
      value: 12,
      label: {message: 'Twelve'},
      icon,
    });
  });

  it('builds a new node on every call', () => {
    expect(cmd('file.save')).not.toBe(cmd('file.save'));
  });
});

describe('sep', () => {
  it('is a separator node', () => {
    expect(sep).toEqual({type: 'separator'});
  });
});
