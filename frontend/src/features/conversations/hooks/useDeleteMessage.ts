import { useState } from "react";
import { socket } from "@/lib/socket";
import type { ChatMessage } from "@/features/conversations/types";

type DeleteMessageAck = {
  ok: boolean;
  message?: ChatMessage;
  error?: string;
};

const DELETE_TIMEOUT_MS = 10_000;

export function useDeleteMessage() {
  const [isDeleting, setIsDeleting] = useState(false);

  const remove = async (messageId: string): Promise<DeleteMessageAck> => {
    if (!socket.connected) {
      return {
        ok: false,
        error: "You're offline. Please reconnect and try again.",
      };
    }

    setIsDeleting(true);
    try {
      return await socket
        .timeout(DELETE_TIMEOUT_MS)
        .emitWithAck("message:delete", { messageId });
    } catch (error) {
      return {
        ok: false,
        error:
          error instanceof Error ? error.message : "Unable to delete message",
      };
    } finally {
      setIsDeleting(false);
    }
  };

  return { remove, isDeleting };
}
