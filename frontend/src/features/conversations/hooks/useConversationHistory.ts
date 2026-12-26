import { useInfiniteQuery } from "@tanstack/react-query";
import { conversationApi } from "@/features/conversations/api/conversation.api";
import type { UserSearchResult } from "@/features/user/types";

export function useConversationHistory(
  conversationId: string | null,
  selectedChatUser: UserSearchResult | null,
) {
  return useInfiniteQuery({
    queryKey: ["conversations", conversationId, "history"],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      conversationApi.history(
        conversationId as string,
        pageParam ?? undefined,
      ),
    getNextPageParam: (lastPage) =>
      lastPage.data.hasMore
        ? (lastPage.data.nextCursor ?? undefined)
        : undefined,
    enabled: Boolean(conversationId && selectedChatUser),
  });
}
