import { parseAsString, useQueryState } from "nuqs";
import { useMemo, useState } from "react";
import { AmbientBackground } from "@/components/layout/AmbientBackground";
import { ChatPlaceholder } from "@/features/conversations/components/ChatPlaceholder";
import { ChatSidebar } from "@/features/conversations/components/ChatSidebar";
import { ChatWindow } from "@/features/conversations/components/ChatWindow";
import { useAuthStore } from "@/stores/authStore";
import { useConversationsStore } from "@/stores/conversationsStore";
import type { ConversationDetails } from "@/features/conversations/types";
import type { UserSearchResult } from "@/features/user/types";
import { cn } from "@/lib/cn";

export function ConversationsPage() {
  const user = useAuthStore((state) => state.user);
  const [selectedConversationId, setSelectedConversationId] = useQueryState(
    "conversation",
    parseAsString,
  );

  const [chatSelection, setChatSelection] = useState<UserSearchResult | null>(
    null,
  );
  const conversations = useConversationsStore((state) => state.conversations);
  const chatUser = useMemo(() => {
    if (
      chatSelection &&
      (!selectedConversationId ||
        chatSelection.conversationId === selectedConversationId)
    ) {
      return chatSelection;
    }

    if (!selectedConversationId) return null;
    const conversation = conversations.find(
      (item) => item.conversationId === selectedConversationId,
    );
    if (!conversation) return null;

    if (conversation.type === "GROUP" && conversation.group) {
      return {
        id: selectedConversationId,
        username: conversation.group.name,
        name: conversation.group.name,
        image: conversation.group.avatar,
        conversationId: selectedConversationId,
        type: "GROUP" as const,
        group: { ...conversation.group, members: conversation.members },
        members: conversation.members,
      };
    }
    return conversation.user
      ? {
          ...conversation.user,
          conversationId: selectedConversationId,
          type: "DIRECT" as const,
        }
      : null;
  }, [chatSelection, conversations, selectedConversationId]);

  const handleSelectChatUser = (user: UserSearchResult) => {
    setChatSelection(user);
    if (user.conversationId) {
      setSelectedConversationId(user.conversationId);
      return;
    }
    setSelectedConversationId(null);
  };

  const handleBack = () => {
    setChatSelection(null);
    void setSelectedConversationId(null);
  };

  const handleConversationCreated = (conversationId: string) => {
    setChatSelection((current) =>
      current ? { ...current, conversationId } : current,
    );
    void setSelectedConversationId(conversationId);
  };

  const handleSelectionUpdated = (details: ConversationDetails) => {
    setChatSelection((current) => {
      const selection = current ?? chatUser;
      return selection
        ? {
            ...selection,
            group: details.group
              ? { ...details.group, members: details.conversation_members }
              : selection.group,
            members: details.conversation_members,
          }
        : null;
    });
  };

  if (!user) return null;

  return (
    <div className="relative h-dvh overflow-hidden bg-slate-100 p-0 md:p-4 lg:p-6">
      <AmbientBackground />

      <div className="relative mx-auto flex h-full max-w-[1440px] flex-col overflow-hidden bg-white shadow-soft md:flex-row md:rounded-3xl md:border md:border-slate-200">
        <ChatSidebar
          user={user}
          selectedConversationId={selectedConversationId}
          onSelectChatUser={handleSelectChatUser}
          className={cn(
            "h-full w-full shrink-0 border-r border-border md:w-[340px]",
            chatUser && "hidden md:flex",
          )}
        />

        {chatUser ? (
          <ChatWindow
            key={chatUser.id}
            user={user}
            conversationId={selectedConversationId}
            selectedChatUser={chatUser}
            onBack={handleBack}
            onConversationCreated={handleConversationCreated}
            onSelectionUpdated={handleSelectionUpdated}
          />
        ) : (
          <ChatPlaceholder className="hidden md:flex" />
        )}
      </div>
    </div>
  );
}
