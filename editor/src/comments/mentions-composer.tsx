import React, {useEffect, useMemo, useRef, useState} from 'react';
import clsx from 'clsx';
import {Mention, MentionsInput} from 'react-mentions';
import {Avatar} from '../ui';
import {message, useTrans} from '../i18n';
import {avatarIdentity, DocPerson, personName, useComposerOpenFlag, useDocPeople} from './store';
import {type CommentComposerProps, COMPOSER_MIN_HEIGHT, ComposerActions, type ComposerVariant, ComposerFrame} from './comment-composer';
import './comments.css';

const TOKEN = /@\[([^\]\r\n]+)\]\([^)\r\n]+\)/g;

function plainMentions(value: string): string {
  return value.replace(TOKEN, '@$1');
}

function inputStyle(variant: ComposerVariant) {
  return {
    control: {fontSize: 14, lineHeight: '20px'},
    '&multiLine': {
      control: {minHeight: COMPOSER_MIN_HEIGHT[variant]},
      highlighter: {padding: 0, border: 'none'},
      input: {padding: 0, border: 'none', outline: 'none', fontSize: 14, lineHeight: '20px', overflow: 'auto'},
    },
    suggestions: {
      zIndex: 60000,
      list: {},
      item: {padding: 0},
    },
  };
}

export function MentionsComposer({
  variant = 'inline',
  placeholder = message('Add a comment'),
  initialValue = '',
  submitLabel = message('Post'),
  autoFocus,
  focusToken,
  context,
  onValueChange,
  onSubmit,
  onCancel,
}: CommentComposerProps) {
  const {trans} = useTrans();
  const people = useDocPeople();
  const [value, setValue] = useState(initialValue);
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const data = useMemo(() => people.map(person => ({id: person.id, display: personName(person), person})), [people]);
  const style = useMemo(() => inputStyle(variant), [variant]);
  const plain = plainMentions(value).trim();

  useComposerOpenFlag(variant === 'floating' || focused);
  useEffect(() => {
    if (!autoFocus && !focusToken) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => window.clearTimeout(timer);
  }, [autoFocus, focusToken]);

  const change = (next: string) => {
    setValue(next);
    onValueChange?.(next);
  };

  const submit = () => {
    if (!plain) return;
    onSubmit(plain);
    change('');
  };

  return (
    <ComposerFrame
      variant={variant}
      context={context}
      data-docs-composer={variant}
      onFocus={() => setFocused(true)}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
      }}
      actions={<ComposerActions submitLabel={submitLabel} canSubmit={!!plain} onSubmit={submit} onCancel={onCancel} />}
    >
      <div className={clsx(variant !== 'inline' && 'max-h-[180px] overflow-y-auto docs-scrollbar')}>
        <MentionsInput
          inputRef={inputRef}
          value={value}
          onChange={(_: unknown, next: string) => change(next)}
          onKeyDown={(event: React.KeyboardEvent) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              submit();
            } else if (event.key === 'Escape' && onCancel) {
              event.stopPropagation();
              onCancel();
            }
          }}
          placeholder={trans(placeholder)}
          style={style}
          className="docs-mentions"
          suggestionsPortalHost={document.body}
          allowSuggestionsAboveCursor
          a11ySuggestionsListLabel={trans(message('Suggested mentions'))}
        >
          <Mention
            trigger="@"
            data={data}
            displayTransform={(_: unknown, display: string) => `@${display}`}
            renderSuggestion={suggestion => <MentionRow person={people.find(person => person.id === suggestion.id)} />}
            appendSpaceOnAdd
            style={{}}
          />
        </MentionsInput>
      </div>
    </ComposerFrame>
  );
}

function MentionRow({person}: {person?: DocPerson}) {
  if (!person) return null;
  return (
    <span className="flex items-center gap-10 px-10 py-6">
      <Avatar size="sm" src={person.avatarUrl ?? undefined} fallback="initials" {...avatarIdentity(personName(person), person.email)} />
      <span className="min-w-0">
        <span className="block truncate text-sm text-main">{personName(person)}</span>
        {person.email && <span className="block truncate text-xs text-muted">{person.email}</span>}
      </span>
    </span>
  );
}
