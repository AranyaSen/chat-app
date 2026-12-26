import { AppError } from "@/utils/appError.js";
import { Request, Response } from "express";
import { getIO } from "@/sockets/io.js";
import { ConversationsService } from "./conversation.services.js";

export const chatsList = async (req: Request, res: Response) => {
  const userId = req.user?.userId;
  const isActive = req.user?.isActive;
  const isVerified = req.user?.isVerified;

  if (!userId) {
    throw new AppError("UNAUTHORIZED", 401);
  }

  if (!isActive) {
    throw new AppError("User is not active", 403);
  }

  if (!isVerified) {
    throw new AppError("User is not verified", 403);
  }

  const chatsList = await ConversationsService.getUserChatsList(userId);

  return res.status(200).json({
    success: true,
    message: "Chats list fetched successfully",
    data: chatsList,
  });
};

export const getConversationMembers = async (req: Request, res: Response) => {
  const conversationId = req.params.conversationId as string;
  const currentUserId = req.user?.userId;

  if (!currentUserId) {
    throw new AppError("UNAUTHORIZED", 401);
  }

  const conversationMembers = await ConversationsService.getConversationMembers(
    currentUserId,
    conversationId,
  );

  return res.status(200).json({
    success: true,
    message: "Conversation fetched successfully",
    data: conversationMembers,
  });
};

export const findDirectConversation = async (req: Request, res: Response) => {
  const userId = req.params.userId as string;
  const currentUserId = req.user?.userId;

  if (!currentUserId) {
    throw new AppError("UNAUTHORIZED", 401);
  }

  const conversationId = await ConversationsService.findDirectConversation(
    currentUserId,
    userId,
  );

  return res.status(200).json({
    success: true,
    message: "Conversation fetched successfully",
    data: conversationId,
  });
};

export const getConversationHistory = async (req: Request, res: Response) => {
  const conversationId = req.params.conversationId as string;
  const currentUserId = req.user?.userId;
  const { cursor, limit } = req.query as {
    cursor?: string;
    limit?: number;
  };

  if (!currentUserId) {
    throw new AppError("UNAUTHORIZED", 401);
  }

  const conversationHistory = await ConversationsService.getConversationHistory(
    currentUserId,
    conversationId,
    cursor ?? null,
    limit ?? 30,
  );

  return res.status(200).json({
    success: true,
    message: "Conversation history fetched successfully",
    data: conversationHistory,
  });
};

export const createGroup = async (req: Request, res: Response) => {
  const ownerId = req.user?.userId;
  if (!ownerId) {
    throw new AppError("UNAUTHORIZED", 401);
  }

  const { name, description, memberIds } = req.body as {
    name: string;
    description?: string;
    memberIds: string[];
  };
  const group = await ConversationsService.createGroup(
    ownerId,
    name,
    description,
    memberIds,
  );
  const invitedRooms = memberIds.map((memberId) => `user:${memberId}`);
  getIO().to(invitedRooms).emit("conversation:added", {
    conversationId: group.id,
  });

  return res.status(201).json({
    success: true,
    message: "Group created successfully",
    data: group,
  });
};

export const addGroupMembers = async (req: Request, res: Response) => {
  const actorId = req.user?.userId;
  if (!actorId) {
    throw new AppError("UNAUTHORIZED", 401);
  }

  const conversationId = req.params.conversationId as string;
  const { memberIds } = req.body as { memberIds: string[] };
  const group = await ConversationsService.addGroupMembers(
    actorId,
    conversationId,
    memberIds,
  );
  const addedRooms = memberIds
    .filter((memberId) => memberId !== actorId)
    .map((memberId) => `user:${memberId}`);
  if (addedRooms.length > 0) {
    getIO().to(addedRooms).emit("conversation:added", { conversationId });
  }

  return res.status(200).json({
    success: true,
    message: "Group members added successfully",
    data: group,
  });
};

export const removeGroupMember = async (req: Request, res: Response) => {
  const actorId = req.user?.userId;
  if (!actorId) {
    throw new AppError("UNAUTHORIZED", 401);
  }

  const conversationId = req.params.conversationId as string;
  const memberId = req.params.memberId as string;
  const group = await ConversationsService.removeGroupMember(
    actorId,
    conversationId,
    memberId,
  );
  const io = getIO();
  io.in(`user:${memberId}`).socketsLeave(conversationId);
  io.to(`user:${memberId}`).emit("conversation:removed", { conversationId });

  return res.status(200).json({
    success: true,
    message: "Group member removed successfully",
    data: group,
  });
};
