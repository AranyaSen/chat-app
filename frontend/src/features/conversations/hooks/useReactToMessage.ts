import { useState } from "react";
import { socket } from "@/lib/socket";
import type { MessageReaction } from "@/features/conversations/types";

type ReactionPayload = {
  messageId: string;
  reaction: string;
};

type ReactionAck = {
  ok: boolean;
  reaction?: MessageReaction;
  error?: string;
};

const REACTION_TIMEOUT_MS = 10_000;

export function useReactToMessage() {
  const [isReacting, setIsReacting] = useState(false);

  const react = async (payload: ReactionPayload): Promise<ReactionAck> => {
    if (!socket.connected) {
      return { ok: false, error: "You're offline. Please reconnect and try again." };
    }

    setIsReacting(true);
    try {
      return await socket
        .timeout(REACTION_TIMEOUT_MS)
        .emitWithAck("message:react", payload);
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : "Unknown error occurred",
      };
    } finally {
      setIsReacting(false);
    }
  };

  return { react, isReacting };
}
