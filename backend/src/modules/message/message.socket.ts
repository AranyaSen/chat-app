import { Server, Socket } from "socket.io";
import { MessageServices } from "./message.services.js";
import {
  DeleteMessageAck,
  DeleteMessagePayload,
  SendMessageAck,
  SendMessagePayload,
} from "./message.types.js";

export const registerMessage = (io: Server, socket: Socket): void => {
  socket.on(
    "message:send",
    async (
      payload: SendMessagePayload,
      ack: ((response: SendMessageAck) => void) | undefined,
    ) => {
      try {
        const senderId = socket.data?.user?.userId;
        const recipientId = payload?.recipientId;
        const conversationId = payload?.conversationId;
        const content = payload?.content;

        const { message, userIds } = await MessageServices.sendMessage(
          senderId,
          recipientId,
          conversationId,
          content,
        );

        const rooms = [
          message.conversation_id,
          ...userIds.map((userId) => `user:${userId}`),
        ];
        io.to(rooms).emit("message:new", message);

        ack?.({ ok: true, message });
      } catch (error) {
        ack?.({
          ok: false,
          error: error instanceof Error ? error.message : "Unable to send message",
        });
      }
    },
  );

  socket.on(
    "message:delete",
    async (
      payload: DeleteMessagePayload,
      ack: ((response: DeleteMessageAck) => void) | undefined,
    ) => {
      try {
        const userId = socket.data?.user?.userId;
        const { message, userIds } = await MessageServices.deleteMessage(
          payload?.messageId,
          userId,
        );
        const rooms = [
          message.conversation_id,
          ...userIds.map((memberId) => `user:${memberId}`),
        ];
        io.to(rooms).emit("message:deleted", message);
        ack?.({ ok: true, message });
      } catch (error) {
        ack?.({
          ok: false,
          error: error instanceof Error ? error.message : "Unable to delete message",
        });
      }
    },
  );
};
