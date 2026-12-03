import {createContext, ReactNode, useCallback, useContext, useMemo} from 'react';
import {interpolate, MessageDescriptor} from './message';

export type Translate = (descriptor: MessageDescriptor) => string;

interface I18nValue {
  locale: string;
  translate: Translate;
}

const englishKey: Translate = descriptor => descriptor.message;

const I18nContext = createContext<I18nValue>({locale: 'en', translate: englishKey});

interface I18nProviderProps {
  locale?: string;
  translate?: Translate;
  children: ReactNode;
}

export function I18nProvider({locale = 'en', translate = englishKey, children}: I18nProviderProps) {
  const value = useMemo(() => ({locale, translate}), [locale, translate]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  return useContext(I18nContext);
}

export function useLocale(): string {
  return useContext(I18nContext).locale;
}

export function useTrans() {
  const {translate} = useContext(I18nContext);
  const trans = useCallback(
    (descriptor: MessageDescriptor) => interpolate(translate({message: descriptor.message}), descriptor.values),
    [translate],
  );
  return {trans};
}
