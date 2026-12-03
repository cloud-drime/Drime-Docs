import {useEffect, useMemo, useRef} from 'react';
import clsx from 'clsx';
import {Avatar} from '../../../ui';
import {FormattedRelativeTime, message, Trans} from '../../../i18n';
import {useEngine} from '../../../engine/engine-context';
import {useCommandRunner} from '../../../commands/command-context';
import {PanelHeader} from '../../../shell/panels/panel-header';
import {EmptyArtwork} from '../../../comments/empty-artwork';
import {COMPOSER_INSET, CommentComposer} from '../../../comments/comment-composer';
import {ChatBubblesIcon} from '@drime-docs/icons';
import {avatarIdentity, ChatMessage, useAvatarOf, useChatMessages, useReviewHost, useReviewState} from './review-store';

const GROUP_MS = 5 * 60_000;

interface Group {
  key: string;
  userId: string;
  userName: string;
  time: number;
  texts: string[];
}

function groupMessages(messages: ChatMessage[]): Group[] {
  const groups: Group[] = [];
  messages.forEach((entry, index) => {
    const previous = groups[groups.length - 1];
    if (previous && previous.userId === entry.userId && entry.time - previous.time < GROUP_MS) {
      previous.texts.push(entry.text);
    } else {
      groups.push({key: `${index}-${entry.time}`, userId: entry.userId, userName: entry.userName, time: entry.time, texts: [entry.text]});
    }
  });
  return groups;
}

export function ChatPanel() {
  const engine = useEngine();
  const run = useCommandRunner();
  const host = useReviewHost();
  const state = useReviewState();
  const messages = useChatMessages();
  const avatarOf = useAvatarOf();
  const listRef = useRef<HTMLDivElement>(null);
  const groups = useMemo(() => groupMessages(messages), [messages]);

  useEffect(() => {
    engine.store.set('docs:review:chat-panel', true);
    return () => engine.store.set('docs:review:chat-panel', false);
  }, [engine]);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTo({top: list.scrollHeight, behavior: 'smooth'});
  }, [messages.length]);

  return (
    <div className="flex h-full min-h-0 flex-auto flex-col text-main" data-docs-chat-panel>
      <PanelHeader icon={<ChatBubblesIcon size="sm" />} title={<Trans message="Chat" />} closeLabel={message('Close chat')} onClose={() => run('review.chat-panel')} />
      <p className="flex-shrink-0 px-18 py-10 text-xs text-muted" data-docs-chat-note>
        <Trans message="A live conversation with the people in this file now. Messages are not saved in the document." />
      </p>

      <div ref={listRef} className="docs-scrollbar min-h-0 flex-auto overflow-y-auto">
        {groups.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-20 py-24 text-center">
            <EmptyArtwork />
            <p className="text-sm font-medium">
              <Trans message="No messages yet" />
            </p>
            <p className="mt-4 text-xs text-muted">
              <Trans message="Messages stay until everyone leaves the document." />
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2 px-10 py-8">
            {groups.map(group => (
              <div key={group.key} className="flex gap-10 rounded-[10px] px-14 py-10 transition-colors duration-100 hover:bg-hover" data-docs-chat-message>
                <Avatar size="md" src={avatarOf(group.userId)} fallback="initials" {...avatarIdentity(group.userName)} className="flex-shrink-0" />
                <div className="min-w-0 flex-auto">
                  <div className="flex min-w-0 items-baseline gap-6">
                    <span className="min-w-0 truncate text-[13px] font-semibold">{group.userName}</span>
                    <span className="flex-shrink-0 text-xs text-muted">
                      <FormattedRelativeTime date={new Date(group.time)} />
                    </span>
                  </div>
                  {group.texts.map((text, index) => (
                    <p key={index} className="mt-2 whitespace-pre-wrap break-words text-[13px] leading-[20px]">
                      {text}
                    </p>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {state.capabilities.canChat && !state.disconnected && (
        <div className={clsx('flex-shrink-0', COMPOSER_INSET)}>
          <CommentComposer variant="panel" placeholder={message('Type a message')} submitLabel={message('Send')} onSubmit={text => void host('reviewChatSend', text)} />
        </div>
      )}
    </div>
  );
}
