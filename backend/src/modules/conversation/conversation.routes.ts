import { authenticate } from "@/middleware/auth.middleware.js";
import { Router } from "express";
import { validate } from "@/middleware/validate.middleware.js";
import {
  chatsList,
  getConversationMembers,
  findDirectConversation,
  getConversationHistory,
  createGroup,
  addGroupMembers,
  removeGroupMember,
} from "./conversation.controller.js";
import {
  addGroupMembersRequestSchema,
  createGroupRequestSchema,
  getConversationHistoryRequestSchema,
  getConversationRequestSchema,
  removeGroupMemberRequestSchema,
  resolveDirectConversationRequestSchema,
} from "./conversation.validations.js";

const router = Router();

router.get("/", authenticate, chatsList);
router.post(
  "/groups",
  authenticate,
  validate(createGroupRequestSchema),
  createGroup,
);
router.post(
  "/:conversationId/members",
  authenticate,
  validate(addGroupMembersRequestSchema),
  addGroupMembers,
);
router.delete(
  "/:conversationId/members/:memberId",
  authenticate,
  validate(removeGroupMemberRequestSchema),
  removeGroupMember,
);
router.get(
  "/direct/:userId",
  authenticate,
  validate(resolveDirectConversationRequestSchema),
  findDirectConversation,
);
router.get(
  "/history/:conversationId",
  authenticate,
  validate(getConversationHistoryRequestSchema),
  getConversationHistory,
);
router.get(
  "/:conversationId",
  authenticate,
  validate(getConversationRequestSchema),
  getConversationMembers,
);

export const conversationRoutes = router;
