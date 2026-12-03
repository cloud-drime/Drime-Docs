import {renderToStaticMarkup} from 'react-dom/server';
import {describe, expect, it} from 'vitest';
import {I18nProvider} from '../../src/i18n/i18n-context';
import {Trans} from '../../src/i18n/trans';

describe('Trans', () => {
  it('renders a message as text', () => {
    expect(renderToStaticMarkup(<Trans message="Save" />)).toBe('Save');
  });

  it('renders the translation from the provider', () => {
    const translate = () => 'Speichern';
    expect(renderToStaticMarkup(<I18nProvider translate={translate}><Trans message="Save" /></I18nProvider>)).toBe('Speichern');
  });

  it('translates the template before filling in the values', () => {
    const translate = () => 'Hallo :name';
    expect(renderToStaticMarkup(<I18nProvider translate={translate}><Trans message="Hello :name" values={{name: 'Ada'}} /></I18nProvider>)).toBe('Hallo Ada');
  });

  it('replaces placeholders with text and numbers', () => {
    expect(renderToStaticMarkup(<Trans message=":count of :total" values={{count: 2, total: 5}} />)).toBe('2 of 5');
  });

  it('renders an element given as a value', () => {
    expect(renderToStaticMarkup(<Trans message="Hello :name" values={{name: <b>Ada</b>}} />)).toBe('Hello <b>Ada</b>');
  });

  it('renders null and undefined values as nothing', () => {
    expect(renderToStaticMarkup(<Trans message="[:a][:b]" values={{a: null, b: undefined}} />)).toBe('[][]');
  });

  it('wraps tagged text with the function of the same name', () => {
    const link = (parts: string) => <a href="/guide">{parts}</a>;
    expect(renderToStaticMarkup(<Trans message="Read the <link>guide</link> first" values={{link}} />)).toBe('Read the <a href="/guide">guide</a> first');
  });

  it('fills placeholders inside tagged text', () => {
    const strong = (parts: string) => <strong>{parts}</strong>;
    expect(renderToStaticMarkup(<Trans message="<strong>:count files</strong> selected" values={{strong, count: 3}} />)).toBe('<strong>3 files</strong> selected');
  });

  it('keeps a placeholder that has no value', () => {
    expect(renderToStaticMarkup(<Trans message="Hello :name" values={{}} />)).toBe('Hello :name');
  });

  it('keeps a placeholder whose value is a function', () => {
    const link = (parts: string) => <a>{parts}</a>;
    expect(renderToStaticMarkup(<Trans message="Open :link" values={{link}} />)).toBe('Open :link');
  });

  it('keeps a tag as text when no function renders it', () => {
    expect(renderToStaticMarkup(<Trans message="<b>bold</b>" values={{b: 'x'}} />)).toBe('&lt;b&gt;bold&lt;/b&gt;');
  });
});
