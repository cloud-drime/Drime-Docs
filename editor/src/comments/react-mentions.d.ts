declare module 'react-mentions' {
  import type {ComponentType, CSSProperties, KeyboardEvent, ReactNode, Ref} from 'react';

  export interface SuggestionDataItem {
    id: string | number;
    display?: string;
  }

  export interface MentionsInputProps {
    value: string;
    onChange: (event: {target: {value: string}}, newValue: string, newPlainTextValue: string, mentions: unknown[]) => void;
    onKeyDown?: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
    onBlur?: () => void;
    placeholder?: string;
    style?: Record<string, unknown>;
    className?: string;
    inputRef?: Ref<HTMLTextAreaElement>;
    singleLine?: boolean;
    suggestionsPortalHost?: Element;
    allowSuggestionsAboveCursor?: boolean;
    forceSuggestionsAboveCursor?: boolean;
    a11ySuggestionsListLabel?: string;
    children: ReactNode;
  }

  export interface MentionProps {
    trigger: string | RegExp;
    data: SuggestionDataItem[];
    markup?: string;
    displayTransform?: (id: string | number, display: string) => string;
    renderSuggestion?: (suggestion: SuggestionDataItem, search: string, highlightedDisplay: ReactNode, index: number, focused: boolean) => ReactNode;
    appendSpaceOnAdd?: boolean;
    style?: CSSProperties;
  }

  export const MentionsInput: ComponentType<MentionsInputProps>;
  export const Mention: ComponentType<MentionProps>;
}
