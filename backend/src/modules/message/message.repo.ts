import { prisma } from "@/db/client.js";
import { AppError } from "@/utils/appError.js";
import { encryptMessage } from "@/utils/encryption.js";

export class MessageRepo {
  static async sendMessage(
    conversationId: string,
    senderId: string,
    content: string,
  ) {
    const encryptedContent = encryptMessage(content);

    const message = await prisma.messages.create({
      data: {
        conversation_id: conversationId,
        sender_id: senderId,
        content: encryptedContent,
      },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            name: true,
            image: true,
          },
        },
        conversations: {
          select: {
            conversation_members: {
              where: { left_at: null },
              select: { user_id: true },
            },
          },
        },
      },
    });

    const { conversations, ...chatMessage } = message;
    if (!conversations) {
      throw new AppError("CONVERSATION_NOT_FOUND", 404);
    }
    return {
      message: { ...chatMessage, content },
      userIds: conversations.conversation_members.map((member) => member.user_id),
    };
  }

  static async deleteMessage(messageId: string, userId: string) {
    const message = await prisma.messages.findFirst({
      where: {
        id: messageId,
        conversations: {
          conversation_members: {
            some: { user_id: userId, left_at: null },
          },
        },
      },
      select: {
        id: true,
        conversation_id: true,
        sender_id: true,
        deleted_at: true,
      },
    });
    if (!message) {
      throw new AppError("MESSAGE_NOT_FOUND", 404);
    }
    if (message.sender_id !== userId) {
      throw new AppError("You can only delete your own messages", 403);
    }
    if (message.deleted_at) {
      throw new AppError("MESSAGE_ALREADY_DELETED", 400);
    }

    const deleted = await prisma.messages.update({
      where: { id: messageId },
      data: { content: encryptMessage(""), deleted_at: new Date() },
      include: {
        user: {
          select: { id: true, username: true, name: true, image: true },
        },
        conversations: {
          select: {
            conversation_members: {
              where: { left_at: null },
              select: { user_id: true },
            },
          },
        },
      },
    });
    const { conversations, ...chatMessage } = deleted;
    if (!conversations) {
      throw new AppError("CONVERSATION_NOT_FOUND", 404);
    }
    return {
      message: { ...chatMessage, content: null },
      userIds: conversations.conversation_members.map((member) => member.user_id),
    };
  }
}
