import type { ApiResponse } from "@/features/auth/types/auth.types";
import type {
  ConversationDetails,
  ConversationHistoryPage,
  ConversationListItem,
} from "@/features/conversations/types";
import { api } from "@/lib/api";

export const conversationApi = {
  async list() {
    const response =
      await api.get<ApiResponse<ConversationListItem[]>>("/conversations");
    return response.data;
  },

  async history(conversationId: string, cursor?: string, limit = 30) {
    const response = await api.get<ApiResponse<ConversationHistoryPage>>(
      `/conversations/history/${encodeURIComponent(conversationId)}`,
      { params: { cursor, limit } },
    );
    return response.data;
  },

  async createGroup(payload: {
    name: string;
    description?: string;
    memberIds: string[];
  }) {
    const response = await api.post<ApiResponse<ConversationDetails>>(
      "/conversations/groups",
      payload,
    );
    return response.data;
  },

  async addGroupMembers(conversationId: string, memberIds: string[]) {
    const response = await api.post<ApiResponse<ConversationDetails>>(
      `/conversations/${encodeURIComponent(conversationId)}/members`,
      { memberIds },
    );
    return response.data;
  },

  async removeGroupMember(conversationId: string, memberId: string) {
    const response = await api.delete<ApiResponse<ConversationDetails>>(
      `/conversations/${encodeURIComponent(conversationId)}/members/${encodeURIComponent(memberId)}`,
    );
    return response.data;
  },
};
