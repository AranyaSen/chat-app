import { useCallback, useEffect, useMemo, useState } from "react";
import { socket } from "@/lib/socket";
import type { ChatMessage, MessageReaction } from "@/features/conversations/types";
import { useConversationsStore } from "@/stores/conversationsStore";

const bySentAt = (left: ChatMessage, right: ChatMessage) =>
  new Date(left.sent_at).getTime() - new Date(right.sent_at).getTime() ||
  left.id.localeCompare(right.id);

const mergeMessages = (current: ChatMessage[], incoming: ChatMessage[]) => {
  const messages = new Map(current.map((message) => [message.id, message]));
  incoming.forEach((message) => messages.set(message.id, message));
  return [...messages.values()].sort(bySentAt);
};

export function useMessages(
  conversationId: string | null,
  peerId: string | null,
  initialMessages: ChatMessage[],
) {
  const [liveMessages, setLiveMessages] = useState<ChatMessage[]>([]);
  const messages = useMemo(
    () => mergeMessages(initialMessages, liveMessages),
    [initialMessages, liveMessages],
  );
  const updateLastMessage = useConversationsStore((s) => s.updateLastMessage);

  useEffect(() => {
    const handleNew = (message: ChatMessage) => {
      const belongsToConversation = conversationId
        ? message.conversation_id === conversationId
        : Boolean(peerId && message.sender_id === peerId);
      if (!belongsToConversation) return;

      setLiveMessages((current) => mergeMessages(current, [message]));
      if (conversationId) {
        updateLastMessage(conversationId, {
          content: message.content ?? undefined,
          sent_at: message.sent_at,
        });
      }
    };

    socket.on("message:new", handleNew);
    return () => {
      socket.off("message:new", handleNew);
    };
  }, [conversationId, peerId, updateLastMessage]);

  const addMessage = useCallback((message: ChatMessage) => {
    setLiveMessages((current) => mergeMessages(current, [message]));
  }, []);

  const markDeleted = useCallback((message: ChatMessage) => {
    setLiveMessages((current) => mergeMessages(current, [message]));
  }, []);

  useEffect(() => {
    const handleDeleted = (message: ChatMessage) => {
      if (conversationId && message.conversation_id !== conversationId) return;
      markDeleted(message);
      if (conversationId) {
        updateLastMessage(conversationId, {
          content: "Message deleted",
          sent_at: message.sent_at,
        });
      }
    };

    socket.on("message:deleted", handleDeleted);
    return () => {
      socket.off("message:deleted", handleDeleted);
    };
  }, [conversationId, markDeleted, updateLastMessage]);

  useEffect(() => {
    const handleReaction = (reaction: MessageReaction) => {
      setLiveMessages((previous) => {
        const current =
          previous.find((message) => message.id === reaction.message_id) ??
          initialMessages.find((message) => message.id === reaction.message_id);
        if (!current) return previous;

        const reactions = current.messageReactions ?? [];
        const existingIndex = reactions.findIndex(
          (item) => item.user_id === reaction.user_id,
        );
        const nextReactions = [...reactions];

        if (existingIndex >= 0) {
          if (reaction.reaction) nextReactions[existingIndex] = reaction;
          else nextReactions.splice(existingIndex, 1);
        } else if (reaction.reaction) {
          nextReactions.push(reaction);
        }

        return mergeMessages(previous, [
          { ...current, messageReactions: nextReactions },
        ]);
      });
    };

    socket.on("reaction:new", handleReaction);
    return () => {
      socket.off("reaction:new", handleReaction);
    };
  }, [initialMessages]);

  return { messages, addMessage, markDeleted };
}
