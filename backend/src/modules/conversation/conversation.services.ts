import { decryptMessage } from "@/utils/encryption.js";
import { ConversationsRepo } from "./conversation.repo.js";
import { generateDirectKey } from "./conversation.utils.js";
import { AppError } from "@/utils/appError.js";

export class ConversationsService {
  static async getUserChatsList(userId: string) {
    const conversations =
      await ConversationsRepo.getUserConversationsList(userId);

    return conversations.map((conversation) => {
      const lastMessage = conversation.lastMessage;
      const group = conversation.group
        ? {
            name: conversation.group.name,
            description: conversation.group.description,
            avatar: conversation.group.avatar,
            created_by: conversation.group.created_by,
            max_members: conversation.group.max_members,
          }
        : null;

      return {
        conversationId: conversation.conversationId,
        type: conversation.type,
        user:
          conversation.type === "DIRECT"
            ? (conversation.members.find(
                (member) => member.user_id !== userId,
              )?.user ?? null)
            : null,
        group,
        members: conversation.members.map((member) => ({
          user_id: member.user_id,
          role: member.role,
          user: member.user,
        })),
        lastMessage: lastMessage
          ? {
              id: lastMessage.id,
              content: lastMessage.deleted_at
                ? "Message deleted"
                : decryptMessage(lastMessage.content),
              sender_id: lastMessage.sender_id,
              sent_at: lastMessage.sent_at,
            }
          : null,
      };
    });
  }

  static async getConversationMembers(
    currentUserId: string,
    conversationId: string,
  ) {
    const conversationMembers = await ConversationsRepo.getConversationMembers(
      currentUserId,
      conversationId,
    );
    if (!conversationMembers) {
      throw new AppError("CONVERSATION_NOT_FOUND", 404);
    }
    return conversationMembers;
  }

  static async findDirectConversation(currentUserId: string, userId: string) {
    if (currentUserId === userId) {
      throw new AppError("Cannot create a conversation with yourself", 400);
    }
    const key = generateDirectKey(currentUserId, userId);

    const conversationId = await ConversationsRepo.findDirectConversation(key);

    return conversationId;
  }

  static async getConversationHistory(
    currentUserId: string,
    conversationId: string,
    cursor: string | null,
    limit: number,
  ) {
    const page = await ConversationsRepo.getConversationHistory(
      currentUserId,
      conversationId,
      cursor,
      limit,
    );

    return {
      ...page,
      messages: page.messages.map((message) => ({
        ...message,
        content: message.deleted_at ? null : decryptMessage(message.content),
      })),
    };
  }

  static async createGroup(
    ownerId: string,
    name: string,
    description: string | undefined,
    memberIds: string[],
  ) {
    if (memberIds.includes(ownerId)) {
      throw new AppError("You are already a member of this group", 400);
    }
    const conversationId = await ConversationsRepo.createGroup(
      ownerId,
      name,
      description,
      memberIds,
    );
    return this.getConversationMembers(ownerId, conversationId);
  }

  static async addGroupMembers(
    actorId: string,
    conversationId: string,
    memberIds: string[],
  ) {
    await ConversationsRepo.addGroupMembers(
      actorId,
      conversationId,
      memberIds,
    );
    return this.getConversationMembers(actorId, conversationId);
  }

  static async removeGroupMember(
    actorId: string,
    conversationId: string,
    memberId: string,
  ) {
    await ConversationsRepo.removeGroupMember(
      actorId,
      conversationId,
      memberId,
    );
    return this.getConversationMembers(actorId, conversationId);
  }
}
