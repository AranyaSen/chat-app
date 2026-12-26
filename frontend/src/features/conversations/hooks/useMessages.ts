import { useEffect, useState } from "react";
import { socket } from "@/lib/socket";
import type { ChatMessage, MessageReaction } from "@/features/conversations/types";
import { useConversationsStore } from "@/stores/conversationsStore";

export function useMessages(
  conversationId: string | null,
  initialMessages: ChatMessage[],
) {
  const [messages, setMessages] = useState<ChatMessage[]>(
    initialMessages ?? [],
  );
  const updateLastMessage = useConversationsStore((s) => s.updateLastMessage);

  // Sync when history loads or conversation changes
  useEffect(() => {
    setMessages(initialMessages);
  }, [initialMessages]);

  // Listen for incoming messages on the active conversation
  useEffect(() => {
    // if (!conversationId) return;

    const handleNew = (message: ChatMessage) => {
      setMessages((prev) => [...prev, message]);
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
  }, [conversationId, updateLastMessage]);

  // Listen for reaction updates
  useEffect(() => {
    const handleReaction = (reaction: MessageReaction) => {
      setMessages((prev) =>
        prev.map((message) => {
          if (message.id !== reaction.message_id) return message;

          const reactions = message.messageReactions ?? [];
          const existingIndex = reactions.findIndex(
            (item) => item.user_id === reaction.user_id,
          );
          const nextReactions = [...reactions];

          if (existingIndex >= 0) {
            if (reaction.reaction) {
              nextReactions[existingIndex] = reaction;
            } else {
              nextReactions.splice(existingIndex, 1);
            }
          } else if (reaction.reaction) {
            nextReactions.push(reaction);
          }

          return { ...message, messageReactions: nextReactions };
        }),
      );
    };

    socket.on("reaction:new", handleReaction);
    return () => {
      socket.off("reaction:new", handleReaction);
    };
  }, []);

  return { messages };
}
