import {useEngineValue} from '../../../engine/engine-context';
import {useReviewState, useReviewUsers} from '../../../comments/store';

export * from '../../../comments/store';

export interface TrackedChangeProp {
  code: string;
  on?: boolean;
  value?: string | number;
  mm?: number;
  rule?: 'atLeast' | 'multiple' | 'exactly';
}

export interface TrackedChange {
  kind: string;
  parts?: {text?: string; object?: string}[];
  props?: TrackedChangeProp[];
  index: number;
  userId: string;
  userName: string;
  date: number;
  lockUserId: string | null;
  locked: boolean;
  goto: boolean;
  editable: boolean;
}

interface ChangesFocus {
  changes: TrackedChange[];
  isShow: boolean;
  x: number;
  y: number;
}

const NO_CHANGES: ChangesFocus = {changes: [], isShow: false, x: 0, y: 0};

export function useTrackedChanges(): ChangesFocus {
  return useEngineValue('docs:review:changes', args => args[0] as ChangesFocus, NO_CHANGES);
}

export interface CommentAnchor {
  canComment: boolean;
  visible: boolean;
  x?: number;
  y?: number;
  right?: number;
  bottom?: number;
  marginX?: number;
  quote?: string;
}

const NO_ANCHOR: CommentAnchor = {canComment: false, visible: false};

export function useCommentAnchor(): CommentAnchor {
  return useEngineValue('docs:review:anchor', args => (args[0] ?? NO_ANCHOR) as CommentAnchor, NO_ANCHOR);
}

export interface ChatMessage {
  userId: string;
  userName: string;
  text: string;
  time: number;
}

const NO_MESSAGES: ChatMessage[] = [];

export function useChatMessages(): ChatMessage[] {
  return useEngineValue('docs:review:chat', args => args[0] as ChatMessage[], NO_MESSAGES);
}

export function useDocumentComposerRequest(): number | null {
  return useEngineValue('docs:review:document-composer', args => (args[0] ?? null) as number | null, null);
}

export function useChatPanelOpen(): boolean {
  return useEngineValue('docs:review:chat-panel', args => !!args[0], false);
}

export function useChatAvailable(): boolean {
  const {capabilities, ready} = useReviewState();
  const {users} = useReviewUsers();
  const messages = useChatMessages();
  const open = useChatPanelOpen();
  const others = new Set(users.filter(user => !user.view).map(user => user.idOriginal)).size > 1;
  return ready && capabilities.canChat && (others || messages.length > 0 || open);
}
