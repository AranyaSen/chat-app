import { ConversationsRepo } from "./conversation.repo.js";
import { Socket } from "socket.io";
import { logger } from "@/config/logger.js";

type JoinPayload = {
  conversationId?: string | null;
  userId?: string | null;
};

type JoinAck = {
  ok: boolean;
  error?: string;
};

export const registerConversationRooms = (
  socket: Socket,
): void => {
  socket.on(
    "conversation:join",
    async (
      payload: JoinPayload,
      ack: ((response: JoinAck) => void) | undefined,
    ) => {
      try {
        const authenticatedUserId = socket.data?.user?.userId;
        if (!authenticatedUserId) {
          ack?.({ ok: false, error: "UNAUTHORIZED" });
          return;
        }

        const activeRoom = socket.data.activeConversationRoom as
          | string
          | undefined;
        let nextRoom: string | null;
        if (payload?.conversationId) {
          const membership = await ConversationsRepo.verifyConversationMember(
            authenticatedUserId,
            payload.conversationId,
          );
          if (!membership || membership.left_at) {
            ack?.({ ok: false, error: "CONVERSATION_NOT_FOUND" });
            return;
          }
          nextRoom = payload.conversationId;
        } else {
          if (payload?.userId !== authenticatedUserId) {
            ack?.({ ok: false, error: "INVALID_USER_ROOM" });
            return;
          }
          nextRoom = null;
        }

        if (activeRoom && activeRoom !== nextRoom) {
          await socket.leave(activeRoom);
        }
        if (nextRoom) {
          await socket.join(nextRoom);
          socket.data.activeConversationRoom = nextRoom;
        } else {
          await socket.join(`user:${authenticatedUserId}`);
          delete socket.data.activeConversationRoom;
        }
        ack?.({ ok: true });
      } catch (error) {
        ack?.({
          ok: false,
          error:
            error instanceof Error ? error.message : "Unable to join conversation",
        });
      }
    },
  );

  socket.on(
    "conversation:leave",
    async (
      payload: JoinPayload,
      ack: ((response: JoinAck) => void) | undefined,
    ) => {
      try {
        const activeRoom = socket.data.activeConversationRoom as
          | string
          | undefined;
        if (activeRoom && payload?.conversationId === activeRoom) {
          await socket.leave(activeRoom);
          delete socket.data.activeConversationRoom;
        }
        ack?.({ ok: true });
      } catch (error) {
        logger.error({ err: error }, "Failed to leave conversation room");
        ack?.({
          ok: false,
          error:
            error instanceof Error ? error.message : "Unable to leave conversation",
        });
      }
    },
  );
};
