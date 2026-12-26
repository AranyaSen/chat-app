export type ChatUser = {
  id: string;
  username: string;
  name: string;
  image?: string | null;
};

export type MessageReaction = {
  id: string;
  message_id: string;
  user_id: string;
  reaction: string;
  created_at: string;
};

export type ChatMessage = {
  id: string;
  sent_at: string;
  content: string | null;
  edited_at: string | null;
  sender_id: string;
  user: string | { username: string; image?: string | null };
  messageReactions?: MessageReaction[];
};

type LastMessagePreview = {
  id?: string;
  content?: string | null;
  sender_id?: string;
  sent_at?: string;
};
export type ConversationListItem = {
  conversationId: string | null;
  user: ChatUser | null;
  lastMessage?: LastMessagePreview;
};
