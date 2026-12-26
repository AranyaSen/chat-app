export type ChatUser = {
  id: string;
  username: string;
  name: string;
  image?: string | null;
};

export type GroupMember = {
  user_id: string;
  role: "OWNER" | "MEMBER";
  joined_at?: string;
  user: ChatUser;
};

export type ConversationGroup = {
  name: string;
  description?: string | null;
  avatar?: string | null;
  created_by: string;
  max_members: number;
  members?: GroupMember[];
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
  conversation_id: string;
  sent_at: string;
  content: string | null;
  edited_at: string | null;
  deleted_at: string | null;
  sender_id: string;
  user: ChatUser;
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
  type: "DIRECT" | "GROUP";
  user: ChatUser | null;
  group: ConversationGroup | null;
  members: GroupMember[];
  lastMessage?: LastMessagePreview | null;
};

export type ConversationHistoryPage = {
  messages: ChatMessage[];
  nextCursor: string | null;
  hasMore: boolean;
};

export type ConversationDetails = {
  id: string;
  type: "DIRECT" | "GROUP";
  group: Omit<ConversationGroup, "members"> | null;
  conversation_members: GroupMember[];
};
