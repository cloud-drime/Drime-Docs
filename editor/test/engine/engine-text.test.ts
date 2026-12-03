import {describe, expect, it, vi} from 'vitest';
import {engineText} from '../../src/engine/engine-text';
import type {MessageDescriptor} from '../../src/i18n/message';

const shout = (descriptor: MessageDescriptor) => descriptor.message.toUpperCase();

describe('engineText', () => {
  it('maps engine strings to their English messages without a translator', () => {
    const text = engineText('word', undefined);
    expect(text['Diagram Title']).toBe('Chart title');
    expect(text.Hyperlink).toBe('Link');
    expect(text['Zero Divide']).toBe('Division by zero');
  });

  it('gives every document type the shared chart and text strings', () => {
    for (const type of ['word', 'cell', 'slide'] as const) {
      const text = engineText(type, undefined);
      expect(text.Series).toBe('Series');
      expect(text['X Axis']).toBe('X axis');
      expect(text['Your text here']).toBe('Your text here');
    }
  });

  it('gives each document type only its own strings', () => {
    expect(engineText('slide', undefined)['Slide title']).toBe('Click to add title');
    expect(engineText('word', undefined)['Slide title']).toBeUndefined();
    expect(engineText('cell', undefined)['Table of Contents']).toBeUndefined();
    expect(engineText('cell', undefined).PivotTable).toBe('Pivot table');
  });

  it('runs every message through the translator', () => {
    const text = engineText('word', shout);
    expect(text['Diagram Title']).toBe('CHART TITLE');
    expect(text.Normal).toBe('NORMAL');
  });

  it('passes the translator the message descriptor', () => {
    const translate = vi.fn((descriptor: MessageDescriptor) => descriptor.message);
    engineText('slide', translate);
    expect(translate).toHaveBeenCalledWith({message: 'Click to add notes'});
  });

  it('keeps the trailing space the engine expects after a string', () => {
    const text = engineText('word', () => 'auf Seite');
    expect(text['on page ']).toBe('auf Seite ');
    expect(text.above).toBe('auf Seite');
  });

  it('drops trailing whitespace a translation adds', () => {
    expect(engineText('word', () => 'Kopfzeile  ').Header).toBe('Kopfzeile');
  });

  it('derives the zero-decimal currency and comma styles from their translations', () => {
    const german: Record<string, string> = {Currency: 'Währung', Comma: 'Komma'};
    const text = engineText('cell', descriptor => german[descriptor.message] ?? descriptor.message);
    expect(text['Currency [0]']).toBe('Währung [0]');
    expect(text['Comma [0]']).toBe('Komma [0]');
  });

  it('names the six accent cell styles and their tints', () => {
    const text = engineText('cell', undefined);
    expect(text.Accent1).toBe('Accent1');
    expect(text.Accent6).toBe('Accent6');
    expect(text['20% - Accent1']).toBe('20% - Accent1');
    expect(text['60% - Accent6']).toBe('60% - Accent6');
    expect(text.Accent7).toBeUndefined();
    expect(text['80% - Accent1']).toBeUndefined();
  });

  it('builds the accent style names from the translated word', () => {
    const text = engineText('cell', descriptor => (descriptor.message === 'Accent' ? 'Akzent' : descriptor.message));
    expect(text.Accent3).toBe('Akzent3');
    expect(text['40% - Accent3']).toBe('40% - Akzent3');
  });

  it('adds no cell styles to other document types', () => {
    expect(engineText('word', undefined).Accent1).toBeUndefined();
    expect(engineText('slide', undefined)['Currency [0]']).toBeUndefined();
  });
});
