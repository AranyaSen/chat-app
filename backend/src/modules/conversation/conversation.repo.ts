import { prisma } from "@/db/client.js";
import { AppError } from "@/utils/appError.js";

export class ConversationsRepo {
  static async getUserConversationsList(userId: string) {
    const conversations = await prisma.conversation_Members.findMany({
      where: {
        user_id: userId,
        left_at: null,
      },
      select: {
        conversation: {
          select: {
            id: true,
            type: true,
            conversation_members: {
              where: {
                left_at: null,
              },
              select: {
                user_id: true,
                role: true,
                user: {
                  select: {
                    id: true,
                    username: true,
                    name: true,
                    image: true,
                  },
                },
              },
            },
            messages: {
              orderBy: { sent_at: "desc" },
              take: 1,
              select: {
                id: true,
                content: true,
                sender_id: true,
                sent_at: true,
                deleted_at: true,
              },
            },
          },
        },
      },
    });

    const groupConversationIds = conversations
      .filter(({ conversation }) => conversation.type === "GROUP")
      .map(({ conversation }) => conversation.id);
    const groups = groupConversationIds.length
      ? await prisma.groups.findMany({
          where: { conversation_id: { in: groupConversationIds } },
          select: {
            conversation_id: true,
            name: true,
            description: true,
            avatar: true,
            created_by: true,
            max_members: true,
          },
        })
      : [];
    const groupByConversationId = new Map(
      groups.map((group) => [group.conversation_id, group]),
    );

    return conversations.map(({ conversation }) => ({
      conversationId: conversation.id,
      type: conversation.type,
      members: conversation.conversation_members,
      group: groupByConversationId.get(conversation.id) ?? null,
      lastMessage: conversation.messages[0] ?? null,
    }));
  }

  static async getConversationMembers(
    currentUserId: string,
    conversationId: string,
  ) {
    const conversation = await prisma.conversations.findFirst({
      where: {
        id: conversationId,
        conversation_members: {
          some: {
            user_id: currentUserId,
            left_at: null,
          },
        },
      },
      select: {
        id: true,
        type: true,
        conversation_members: {
          where: { left_at: null },
          select: {
            user_id: true,
            user: {
              select: {
                id: true,
                username: true,
                name: true,
                image: true,
              },
            },
            role: true,
            joined_at: true,
          },
        },
      },
    });
    if (!conversation) return null;

    const group =
      conversation.type === "GROUP"
        ? await prisma.groups.findFirst({
            where: { conversation_id: conversationId },
            select: {
              name: true,
              description: true,
              avatar: true,
              created_by: true,
              max_members: true,
            },
          })
        : null;

    return { ...conversation, group };
  }

  static async findDirectConversation(key: string) {
    return prisma.conversations.findFirst({
      where: {
        type: "DIRECT",
        direct_key: key,
      },
      select: {
        id: true,
      },
    });
  }

  static async getConversationHistory(
    currentUserId: string,
    conversationId: string,
    cursor: string | null,
    limit: number,
  ) {
    const membership = await prisma.conversation_Members.findUnique({
      where: {
        conversation_id_user_id: {
          conversation_id: conversationId,
          user_id: currentUserId,
        },
      },
      select: { left_at: true },
    });
    if (!membership || membership.left_at) {
      throw new AppError("CONVERSATION_NOT_FOUND", 404);
    }

    if (cursor) {
      const cursorMessage = await prisma.messages.findFirst({
        where: { id: cursor, conversation_id: conversationId },
        select: { id: true },
      });
      if (!cursorMessage) {
        throw new AppError("Invalid conversation history cursor", 400);
      }
    }

    const messages = await prisma.messages.findMany({
      where: {
        conversation_id: conversationId,
      },
      orderBy: [{ sent_at: "desc" }, { id: "desc" }],
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      take: limit + 1,
      select: {
        id: true,
        sent_at: true,
        content: true,
        edited_at: true,
        deleted_at: true,
        sender_id: true,
        user: {
          select: {
            id: true,
            username: true,
            name: true,
            image: true,
          },
        },
        messageReactions: true,
      },
    });

    const hasMore = messages.length > limit;
    const page = messages.slice(0, limit);
    return {
      messages: page,
      hasMore,
      nextCursor: hasMore ? page[page.length - 1]?.id ?? null : null,
    };
  }

  static async createNewDirectConversation(
    senderId: string,
    receipentId: string,
    key: string,
  ) {
    const newConversation = await prisma.conversations.upsert({
      where: {
        direct_key: key,
      },
      update: {},
      create: {
        conversation_members: {
          create: [{ user_id: senderId }, { user_id: receipentId }],
        },
        direct_key: key,
      },
      include: {
        conversation_members: true,
      },
    });
    return newConversation;
  }

  static async verifyConversationMember(
    senderId: string,
    conversationId: string,
  ) {
    return await prisma.conversation_Members.findUnique({
      where: {
        conversation_id_user_id: {
          conversation_id: conversationId,
          user_id: senderId,
        },
      },
    });
  }

  static async createGroup(
    ownerId: string,
    name: string,
    description: string | undefined,
    memberIds: string[],
  ) {
    return prisma.$transaction(async (tx) => {
      const verifiedMembers = await tx.users.findMany({
        where: {
          id: { in: memberIds },
          is_active: true,
          is_verified: true,
        },
        select: { id: true },
      });
      if (verifiedMembers.length !== memberIds.length) {
        throw new AppError("One or more selected users are unavailable", 400);
      }

      const conversation = await tx.conversations.create({
        data: {
          type: "GROUP",
          conversation_members: {
            create: [
              { user_id: ownerId, role: "OWNER" },
              ...memberIds.map((user_id) => ({ user_id, role: "MEMBER" as const })),
            ],
          },
        },
        select: { id: true },
      });

      await tx.groups.create({
        data: {
          conversation_id: conversation.id,
          created_by: ownerId,
          name,
          description: description || null,
        },
      });

      return conversation.id;
    });
  }

  static async addGroupMembers(
    actorId: string,
    conversationId: string,
    memberIds: string[],
  ) {
    return prisma.$transaction(async (tx) => {
      const group = await tx.groups.findFirst({
        where: { conversation_id: conversationId },
        select: { max_members: true },
      });
      const owner = await tx.conversation_Members.findUnique({
        where: {
          conversation_id_user_id: {
            conversation_id: conversationId,
            user_id: actorId,
          },
        },
        select: { role: true, left_at: true },
      });
      if (!group || !owner || owner.left_at || owner.role !== "OWNER") {
        throw new AppError("Only the group owner can add members", 403);
      }

      const users = await tx.users.findMany({
        where: {
          id: { in: memberIds },
          is_active: true,
          is_verified: true,
        },
        select: { id: true },
      });
      if (users.length !== memberIds.length) {
        throw new AppError("One or more selected users are unavailable", 400);
      }

      const existing = await tx.conversation_Members.findMany({
        where: { conversation_id: conversationId },
        select: { user_id: true, left_at: true },
      });
      const byUserId = new Map(existing.map((member) => [member.user_id, member]));
      const newMemberIds = memberIds.filter(
        (id) => !byUserId.has(id) || byUserId.get(id)?.left_at,
      );
      const activeCount = existing.filter((member) => !member.left_at).length;
      if (activeCount + newMemberIds.length > group.max_members) {
        throw new AppError("This group has reached its member limit", 400);
      }

      for (const userId of newMemberIds) {
        const previous = byUserId.get(userId);
        if (previous) {
          await tx.conversation_Members.update({
            where: {
              conversation_id_user_id: {
                conversation_id: conversationId,
                user_id: userId,
              },
            },
            data: { left_at: null, joined_at: new Date(), role: "MEMBER" },
          });
        } else {
          await tx.conversation_Members.create({
            data: {
              conversation_id: conversationId,
              user_id: userId,
              role: "MEMBER",
            },
          });
        }
      }
    });
  }

  static async removeGroupMember(
    actorId: string,
    conversationId: string,
    memberId: string,
  ) {
    const group = await prisma.groups.findFirst({
      where: { conversation_id: conversationId },
      select: { conversation_id: true },
    });
    const owner = await prisma.conversation_Members.findUnique({
      where: {
        conversation_id_user_id: {
          conversation_id: conversationId,
          user_id: actorId,
        },
      },
      select: { role: true, left_at: true },
    });
    if (!group || !owner || owner.left_at || owner.role !== "OWNER") {
      throw new AppError("Only the group owner can remove members", 403);
    }
    if (actorId === memberId) {
      throw new AppError("The group owner cannot remove themselves", 400);
    }

    const member = await prisma.conversation_Members.findUnique({
      where: {
        conversation_id_user_id: {
          conversation_id: conversationId,
          user_id: memberId,
        },
      },
      select: { role: true, left_at: true },
    });
    if (!member || member.left_at) {
      throw new AppError("Group member not found", 404);
    }
    await prisma.conversation_Members.update({
      where: {
        conversation_id_user_id: {
          conversation_id: conversationId,
          user_id: memberId,
        },
      },
      data: { left_at: new Date() },
    });
  }
}
