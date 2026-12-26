export type SendMessagePayload = {
  recipientId: string | null;
  conversationId: string | null;
  content: string;
};

export type SendMessageAck = {
  ok: boolean;
  message?: unknown;
  error?: string;
};

export type DeleteMessagePayload = {
  messageId: string;
};

export type DeleteMessageAck = {
  ok: boolean;
  message?: unknown;
  error?: string;
};
