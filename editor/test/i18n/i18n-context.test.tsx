import {renderToStaticMarkup} from 'react-dom/server';
import {describe, expect, it, vi} from 'vitest';
import {I18nProvider, type Translate, useI18n, useLocale, useTrans} from '../../src/i18n/i18n-context';
import {message, type MessageDescriptor} from '../../src/i18n/message';

const GERMAN: Record<string, string> = {Save: 'Speichern', 'Hello :name': 'Hallo :name'};
const german: Translate = descriptor => GERMAN[descriptor.message] ?? descriptor.message;

function Translated({descriptor}: {descriptor: MessageDescriptor}) {
  const {trans} = useTrans();
  return <>{trans(descriptor)}</>;
}

function Locale() {
  return <>{useLocale()}</>;
}

function Context() {
  const {locale, translate} = useI18n();
  return <>{`${locale} ${translate(message('Save'))}`}</>;
}

describe('I18nProvider', () => {
  it('leaves messages in English without a provider', () => {
    expect(renderToStaticMarkup(<Translated descriptor={message('Save')} />)).toBe('Save');
  });

  it('uses English as the locale without a provider', () => {
    expect(renderToStaticMarkup(<Locale />)).toBe('en');
  });

  it('uses English as the locale when the provider names none', () => {
    expect(renderToStaticMarkup(<I18nProvider translate={german}><Locale /></I18nProvider>)).toBe('en');
  });

  it('exposes its locale and translator', () => {
    expect(renderToStaticMarkup(<I18nProvider locale="de" translate={german}><Context /></I18nProvider>)).toBe('de Speichern');
  });
});

describe('useTrans', () => {
  it('translates a message with the provider translator', () => {
    expect(renderToStaticMarkup(<I18nProvider translate={german}><Translated descriptor={message('Save')} /></I18nProvider>)).toBe('Speichern');
  });

  it('fills the values into the translated text', () => {
    const descriptor = message('Hello :name', {values: {name: 'Ada'}});
    expect(renderToStaticMarkup(<I18nProvider translate={german}><Translated descriptor={descriptor} /></I18nProvider>)).toBe('Hallo Ada');
  });

  it('asks the translator for the message without its values', () => {
    const translate = vi.fn(german);
    renderToStaticMarkup(<I18nProvider translate={translate}><Translated descriptor={message('Hello :name', {values: {name: 'Ada'}})} /></I18nProvider>);
    expect(translate).toHaveBeenCalledWith({message: 'Hello :name'});
  });
});
