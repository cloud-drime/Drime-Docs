import {useEffect, useRef, useState} from 'react';
import {ChatBubblesIcon} from '@drime-docs/icons';
import {ToolButton} from '../../../shell/toolbar/toolbar-kit';
import {CommentsButton, HeaderButton} from '../../../comments/header-button';
import {PresenceStrip} from '../../../comments/presence-strip';
import {useChatAvailable, useChatMessages, useChatPanelOpen, useReviewState} from './review-store';

function useUnreadChat(): boolean {
  const messages = useChatMessages();
  const open = useChatPanelOpen();
  const {me} = useReviewState();
  const [unread, setUnread] = useState(false);
  const seen = useRef<number | null>(null);

  useEffect(() => {
    if (open) {
      setUnread(false);
      seen.current = messages.length;
      return;
    }
    if (seen.current === null) {
      seen.current = messages.length;
      return;
    }
    const fresh = messages.slice(seen.current);
    seen.current = messages.length;
    if (fresh.some(entry => entry.userId !== me.id)) setUnread(true);
  }, [messages, open, me.id]);

  return unread;
}

function ChatButton() {
  const available = useChatAvailable();
  const unread = useUnreadChat();
  if (!available) return null;
  return <HeaderButton id="review.chat-panel" icon={<ChatBubblesIcon size="sm" />} dot={unread} />;
}

export function ReviewHeaderActions() {
  return (
    <>
      <PresenceStrip />
      <ChatButton />
      <CommentsButton />
    </>
  );
}

export function AddCommentToolButton() {
  return <ToolButton id="review.add-comment" />;
}
