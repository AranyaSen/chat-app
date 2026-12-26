import { MessagesSquare, UsersRound } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import type { ConversationListItem } from "@/features/conversations/types";
import { getPeerHandle, getPeerName } from "@/features/conversations/utils";
import { cn } from "@/lib/cn";
import { formatMessageTime } from "@/lib/format";
import type { UserSearchResult } from "@/features/user/types";

type ConversationListProps = {
  conversations: ConversationListItem[];
  selectedConversationId: string | null;
  isLoading: boolean;
  onSelectChatUser: (user: UserSearchResult) => void;
  isError: boolean;
};

export function ConversationList({
  conversations,
  selectedConversationId,
  isLoading,
  onSelectChatUser,
  isError,
}: ConversationListProps) {
  const handleConversationClick = (conversation: ConversationListItem) => {
    const { conversationId, type, user, group, members } = conversation;
    if (!conversationId) return;

    if (type === "GROUP" && group) {
      onSelectChatUser({
        id: conversationId,
        username: group.name,
        name: group.name,
        image: group.avatar,
        conversationId,
        type,
        group: { ...group, members },
        members,
      });
      return;
    }

    if (user) onSelectChatUser({ ...user, conversationId, type: "DIRECT" });
  };

  if (isLoading) {
    return (
      <div className="space-y-1.5" aria-label="Loading conversations">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="flex animate-pulse items-center gap-3 rounded-2xl px-3 py-3"
          >
            <span className="size-9 rounded-full bg-muted" />
            <span className="min-w-0 flex-1 space-y-2">
              <span className="block h-2.5 w-24 rounded-full bg-muted" />
              <span className="block h-2 w-32 rounded-full bg-muted/70" />
            </span>
          </div>
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <p className="px-3 py-6 text-center text-[12px] leading-relaxed text-muted-foreground">
        Could not load conversations. Try refreshing the page.
      </p>
    );
  }

  if (conversations.length === 0) {
    return (
      <div className="flex flex-col items-center px-4 py-8 text-center">
        <span className="flex size-11 items-center justify-center rounded-2xl border border-blue-100 bg-blue-50 text-primary">
          <MessagesSquare className="size-5" aria-hidden="true" />
        </span>
        <p className="mt-3 text-[12.5px] font-bold text-foreground">
          No conversations yet
        </p>
        <p className="mt-1 max-w-52 text-[11px] leading-relaxed text-muted-foreground">
          Search for someone above to start a conversation.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-1">
      {conversations.map((conversation) => {
        const { conversationId, type, user, group, members, lastMessage } =
          conversation;
        if (!conversationId) return null;

        const title =
          type === "GROUP" ? group?.name ?? "Group chat" : getPeerName(user);
        const handle = type === "GROUP" ? null : getPeerHandle(user);
        const timestamp = lastMessage?.sent_at;
        const isSelected = conversationId === selectedConversationId;
        const image = type === "GROUP" ? group?.avatar : user?.image;
        const preview =
          lastMessage?.content ??
          (type === "GROUP"
            ? `${members.length} members`
            : "Start a conversation");

        return (
          <button
            key={conversationId}
            type="button"
            onClick={() => handleConversationClick(conversation)}
            className={cn(
              "group flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition-all duration-200",
              isSelected
                ? "bg-blue-50 shadow-[inset_3px_0_0_#2563eb]"
                : "hover:bg-slate-100",
            )}
          >
            <span className="relative">
              <Avatar name={title} src={image} size="md" />
              {type === "GROUP" ? (
                <span className="absolute -bottom-1 -right-1 flex size-5 items-center justify-center rounded-full border-2 border-white bg-blue-100 text-blue-700">
                  <UsersRound className="size-2.5" />
                </span>
              ) : null}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-2">
                <span className="truncate text-[12.5px] font-bold text-foreground">
                  {title}
                </span>
                {timestamp ? (
                  <span className="shrink-0 text-[10px] text-muted-foreground/75">
                    {formatMessageTime(timestamp)}
                  </span>
                ) : null}
              </span>
              <span className="mt-0.5 flex items-baseline justify-between gap-2">
                <span className="truncate text-[11px] text-muted-foreground">
                  {preview}
                </span>
                {handle ? (
                  <span className="shrink-0 text-[10px] font-medium text-secondary-foreground/75">
                    {handle}
                  </span>
                ) : null}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
