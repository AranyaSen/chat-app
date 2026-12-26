import z from "zod";

export const getConversationSchema = z.object({
  conversationId: z.string().trim().min(1, "Conversation ID is required"),
});

export const resolveDirectConversationSchema = z.object({
  userId: z.string().trim().min(1, "User ID is required"),
});

export const getConversationHistorySchema = z.object({
  conversationId: z.string().trim().min(1, "Conversation ID is required"),
});

export const getConversationHistoryQuerySchema = z.object({
  cursor: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(30),
});

const groupMemberIds = z
  .array(z.string().trim().min(1))
  .min(1, "Select at least one member")
  .max(9, "Groups can have at most 10 members")
  .refine((ids) => new Set(ids).size === ids.length, {
    message: "Selected members must be unique",
  });

export const createGroupBodySchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(300).optional(),
  memberIds: groupMemberIds,
});

export const addGroupMembersBodySchema = z.object({
  memberIds: groupMemberIds,
});

export const removeGroupMemberParamsSchema = z.object({
  conversationId: z.string().trim().min(1),
  memberId: z.string().trim().min(1),
});

export const getConversationRequestSchema = z.object({
  params: getConversationSchema,
});

export const resolveDirectConversationRequestSchema = z.object({
  params: resolveDirectConversationSchema,
});

export const getConversationHistoryRequestSchema = z.object({
  params: getConversationHistorySchema,
  query: getConversationHistoryQuerySchema,
});

export const createGroupRequestSchema = z.object({
  body: createGroupBodySchema,
});

export const addGroupMembersRequestSchema = z.object({
  params: getConversationSchema,
  body: addGroupMembersBodySchema,
});

export const removeGroupMemberRequestSchema = z.object({
  params: removeGroupMemberParamsSchema,
});
