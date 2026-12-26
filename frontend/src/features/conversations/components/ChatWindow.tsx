import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ArrowLeft,
  SendHorizonal,
  Smile,
  Sparkles,
  Trash2,
  UsersRound,
} from "lucide-react";
import EmojiPicker, {
  EmojiStyle,
  Theme,
  type EmojiClickData,
} from "emoji-picker-react";
import { toast } from "sonner";
import { InlineAlert } from "@/components/feedback/InlineAlert";
import { Spinner } from "@/components/ui/spinner";
import { Avatar } from "@/components/ui/avatar";
import { useConversationHistory } from "@/features/conversations/hooks/useConversationHistory";
import { useMessages } from "@/features/conversations/hooks/useMessages";
import { useSendMessage } from "@/features/conversations/hooks/useSendMessage";
import { useReactToMessage } from "@/features/conversations/hooks/useReactToMessage";
import { useDeleteMessage } from "@/features/conversations/hooks/useDeleteMessage";
import { useInView } from "@/hooks/useInView";
import { GroupManagerDialog } from "@/features/conversations/components/GroupManagerDialog";
import { useConversationsStore } from "@/stores/conversationsStore";
import type { AuthUser } from "@/features/auth/types/auth.types";
import type {
  ChatMessage,
  ConversationDetails,
  GroupMember,
} from "@/features/conversations/types";
import type { UserSearchResult } from "@/features/user/types";
import { cn } from "@/lib/cn";
import { formatMessageTime } from "@/lib/format";
import { socket } from "@/lib/socket";
import { useConversations } from "../hooks/useConversations";

type ChatWindowProps = {
  user: AuthUser;
  conversationId: string | null;
  selectedChatUser: UserSearchResult;
  className?: string;
  onBack?: () => void;
  onConversationCreated: (conversationId: string) => void;
  onSelectionUpdated: (details: ConversationDetails) => void;
};

type JoinAck = { ok: boolean; error?: string };

export function ChatWindow({
  user,
  conversationId,
  selectedChatUser,
  className,
  onBack,
  onConversationCreated,
  onSelectionUpdated,
}: ChatWindowProps) {
  const history = useConversationHistory(conversationId, selectedChatUser);
  const {
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
  } = history;
  const conversationListQuery = useConversations();
  const { refetch: refetchConversations } = conversationListQuery;
  const initialMessages = useMemo(
    () =>
      (history.data?.pages ?? [])
        .flatMap((page) => page.data.messages)
        .reverse(),
    [history.data?.pages],
  );
  const peerId = selectedChatUser.type === "GROUP" ? null : selectedChatUser.id;
  const { messages, addMessage, markDeleted } = useMessages(
    conversationId,
    peerId,
    initialMessages,
  );
  const { send, isSending } = useSendMessage();
  const { react, isReacting } = useReactToMessage();
  const { remove, isDeleting } = useDeleteMessage();
  const conversationExists = useConversationsStore((state) =>
    state.conversationExists,
  );
  const updateLastMessage = useConversationsStore(
    (state) => state.updateLastMessage,
  );

  const [input, setInput] = useState("");
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [activeReactionMessageId, setActiveReactionMessageId] = useState<
    string | null
  >(null);
  const [showGroupManager, setShowGroupManager] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const composerEmojiPickerRef = useRef<HTMLDivElement>(null);
  const reactionPickerTriggerRef = useRef<HTMLButtonElement>(null);
  const reactionPickerPanelRef = useRef<HTMLDivElement>(null);
  const shouldAutoScroll = useRef(true);
  const pendingScrollOffset = useRef<{ height: number; top: number } | null>(
    null,
  );
  const { ref: historySentinelRef, inView } = useInView<HTMLDivElement>({
    rootMargin: "160px 0px",
  });
  const groupMembers: GroupMember[] =
    selectedChatUser.members ?? selectedChatUser.group?.members ?? [];

  useEffect(() => {
    if (!showEmojiPicker && !activeReactionMessageId) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) return;

      if (
        showEmojiPicker &&
        !composerEmojiPickerRef.current?.contains(event.target)
      ) {
        setShowEmojiPicker(false);
      }

      const clickedReactionPicker =
        reactionPickerTriggerRef.current?.contains(event.target) ||
        reactionPickerPanelRef.current?.contains(event.target);
      if (activeReactionMessageId && !clickedReactionPicker) {
        setActiveReactionMessageId(null);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [activeReactionMessageId, showEmojiPicker]);

  useEffect(() => {
    const joinRoom = () => {
      socket.emit(
        "conversation:join",
        { conversationId, userId: user.id },
        (ack: JoinAck) => {
          if (!ack.ok) {
            toast.error(ack.error ?? "Could not join this conversation.");
          }
        },
      );
    };

    socket.on("connect", joinRoom);
    if (!socket.connected) socket.connect();
    else joinRoom();

    return () => {
      socket.off("connect", joinRoom);
      if (conversationId && socket.connected) {
        socket.emit(
          "conversation:leave",
          { conversationId },
          (ack: JoinAck) => {
            if (!ack.ok) {
              toast.error(ack.error ?? "Could not leave this conversation.");
            }
          },
        );
      }
    };
  }, [conversationId, user.id]);

  useEffect(() => {
    if (!conversationId) return;

    const handleRemoved = (payload: { conversationId: string }) => {
      if (payload.conversationId !== conversationId) return;
      toast.error("You are no longer a member of this group.");
      void refetchConversations();
      onBack?.();
    };

    socket.on("conversation:removed", handleRemoved);
    return () => {
      socket.off("conversation:removed", handleRemoved);
    };
  }, [conversationId, onBack, refetchConversations]);

  const loadOlderMessages = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    pendingScrollOffset.current = {
      height: container.scrollHeight,
      top: container.scrollTop,
    };
    void fetchNextPage();
  }, [fetchNextPage]);

  useEffect(() => {
    if (
      !inView ||
      !hasNextPage ||
      isFetchingNextPage ||
      isFetchNextPageError
    ) {
      return;
    }

    loadOlderMessages();
  }, [
    hasNextPage,
    isFetchNextPageError,
    isFetchingNextPage,
    inView,
    loadOlderMessages,
  ]);

  useLayoutEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    if (pendingScrollOffset.current) {
      const { height, top } = pendingScrollOffset.current;
      container.scrollTop = top + container.scrollHeight - height;
      pendingScrollOffset.current = null;
    } else if (shouldAutoScroll.current) {
      bottomRef.current?.scrollIntoView({ block: "end" });
    }
  }, [messages.length]);

  const handleSend = async () => {
    const content = input.trim();
    if (!content || isSending) return;

    setInput("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";

    const ack = await send({
      recipientId:
        selectedChatUser.type === "GROUP" ? null : selectedChatUser.id,
      conversationId,
      content,
    });
    if (!ack.ok) {
      setInput(content);
      toast.error(ack.error ?? "Failed to send message.");
      return;
    }
    if (!ack.message) return;

    shouldAutoScroll.current = true;
    addMessage(ack.message);
    const messageConversationId = ack.message.conversation_id;
    if (!conversationId) onConversationCreated(messageConversationId);

    if (conversationExists(messageConversationId)) {
      updateLastMessage(messageConversationId, {
        content: ack.message.content ?? undefined,
        sent_at: ack.message.sent_at,
      });
    } else {
      void conversationListQuery.refetch();
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void handleSend();
    }
  };

  const handleInput = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(event.target.value);
    event.target.style.height = "auto";
    event.target.style.height = `${event.target.scrollHeight}px`;
  };

  const handleEmojiSelect = (emojiData: EmojiClickData) => {
    setInput((current) => current + emojiData.emoji);
    setShowEmojiPicker(false);
    textareaRef.current?.focus();
  };

  const handleReaction = async (messageId: string, emoji: string) => {
    setActiveReactionMessageId(null);
    const ack = await react({ messageId, reaction: emoji });
    if (!ack.ok) toast.error(ack.error ?? "Failed to add reaction.");
  };

  const handleDelete = async (messageId: string) => {
    const ack = await remove(messageId);
    if (!ack.ok) {
      toast.error(ack.error ?? "Failed to delete message.");
      return;
    }
    if (ack.message) markDeleted(ack.message);
  };

  const handleGroupUpdated = (details: ConversationDetails) => {
    onSelectionUpdated(details);
    void conversationListQuery.refetch();
  };

  const title =
    selectedChatUser.group?.name ?? selectedChatUser.name ?? selectedChatUser.username;
  const isGroup = selectedChatUser.type === "GROUP";

  return (
    <section
      className={cn(
        "flex min-h-0 min-w-0 flex-1 flex-col bg-white",
        className,
      )}
    >
      <header className="flex min-h-[72px] items-center gap-3 border-b border-border bg-white/95 px-3 py-3 sm:px-5">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:hidden"
            aria-label="Back to conversations"
          >
            <ArrowLeft className="size-5" />
          </button>
        ) : null}
        <Avatar
          name={title}
          src={isGroup ? selectedChatUser.group?.avatar : selectedChatUser.image}
          size="md"
        />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-bold tracking-tight text-foreground sm:text-base">
            {title}
          </h2>
          <p className="truncate text-xs text-muted-foreground">
            {isGroup
              ? `${groupMembers.length} members`
              : selectedChatUser.username
                ? `@${selectedChatUser.username}`
                : ""}
          </p>
        </div>
        {isGroup ? (
          <button
            type="button"
            onClick={() => setShowGroupManager(true)}
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border border-border px-3 text-xs font-semibold text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Manage group members"
          >
            <UsersRound className="size-4" />
            <span className="hidden sm:inline">Members</span>
          </button>
        ) : null}
      </header>

      <div
        ref={scrollContainerRef}
        onScroll={(event) => {
          const element = event.currentTarget;
          shouldAutoScroll.current =
            element.scrollHeight - element.scrollTop - element.clientHeight <
            96;
        }}
        className="min-h-0 flex-1 overflow-y-auto bg-slate-50/70 px-3 py-4 scrollbar-subtle sm:px-6 sm:py-6"
      >
        {history.isLoading && conversationId ? (
          <div className="flex h-full items-center justify-center">
            <Spinner className="size-5" label="Loading conversation" />
          </div>
        ) : null}
        {history.isError ? (
          <InlineAlert tone="error" className="mx-auto max-w-md">
            Could not load this conversation. Please try again.
          </InlineAlert>
        ) : null}

        {messages.length > 0 ? (
          <div className="mx-auto flex max-w-3xl flex-col gap-3">
            <div
              ref={historySentinelRef}
              className="flex min-h-8 items-center justify-center"
            >
              {isFetchingNextPage ? (
                <Spinner className="size-4" label="Loading older messages" />
              ) : null}
              {isFetchNextPageError ? (
                <button
                  type="button"
                  onClick={loadOlderMessages}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Could not load older messages. Try again.
                </button>
              ) : null}
            </div>
            {messages.map((message: ChatMessage) => {
              const isMine = message.sender_id === user.id;
              return (
                <div
                  key={message.id}
                  className={cn(
                    "flex",
                    isMine ? "justify-end" : "justify-start",
                  )}
                >
                  <div
                    className={cn(
                      "group relative max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed shadow-sm sm:max-w-[72%]",
                      isMine
                        ? "rounded-br-md bg-primary text-primary-foreground"
                        : "rounded-bl-md border border-slate-200 bg-white text-foreground",
                    )}
                  >
                    {isGroup && !isMine && !message.deleted_at ? (
                      <p className="mb-1 text-[10px] font-semibold text-blue-700">
                        {message.user.name}
                      </p>
                    ) : null}
                    <p
                      className={cn(
                        "whitespace-pre-wrap wrap-break-word",
                        message.deleted_at && "italic opacity-70",
                      )}
                    >
                      {message.deleted_at
                        ? "This message was deleted"
                        : message.content ?? "Message unavailable"}
                    </p>
                    <p
                      className={cn(
                        "mt-1 text-[10px]",
                        isMine
                          ? "text-primary-foreground/65"
                          : "text-muted-foreground",
                      )}
                    >
                      {formatMessageTime(message.sent_at)}
                      {message.edited_at ? " · edited" : ""}
                    </p>

                    {!message.deleted_at && message.messageReactions?.length ? (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {Array.from(
                          message.messageReactions.reduce((groups, reaction) => {
                            groups.set(
                              reaction.reaction,
                              (groups.get(reaction.reaction) ?? 0) + 1,
                            );
                            return groups;
                          }, new Map<string, number>()),
                        ).map(([emoji, count]) => (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => void handleReaction(message.id, emoji)}
                            className="rounded-full border border-blue-100 bg-blue-50 px-2 py-0.5 text-[11px] text-blue-900 transition-transform hover:-translate-y-0.5"
                          >
                            {emoji}{" "}
                            <span className="text-[9px] text-blue-700">
                              {count}
                            </span>
                          </button>
                        ))}
                      </div>
                    ) : null}

                    {!message.deleted_at ? (
                      <div
                        className={cn(
                          "absolute -top-3 z-10 flex gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100",
                          isMine ? "right-1" : "left-1",
                        )}
                      >
                        <button
                          ref={
                            activeReactionMessageId === message.id
                              ? reactionPickerTriggerRef
                              : null
                          }
                          type="button"
                          disabled={isReacting}
                          onClick={() =>
                            setActiveReactionMessageId((current) =>
                              current === message.id ? null : message.id,
                            )
                          }
                          aria-label="Add reaction"
                          className="flex size-7 items-center justify-center rounded-full border border-border bg-white text-muted-foreground shadow-sm transition-colors hover:text-primary"
                        >
                          <Smile className="size-3.5" />
                        </button>
                        {isMine ? (
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => void handleDelete(message.id)}
                            aria-label="Delete message"
                            className="flex size-7 items-center justify-center rounded-full border border-border bg-white text-muted-foreground shadow-sm transition-colors hover:text-destructive"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        ) : null}
                      </div>
                    ) : null}

                    {activeReactionMessageId === message.id ? (
                      <div
                        ref={reactionPickerPanelRef}
                        className={cn(
                          "absolute bottom-8 z-30",
                          isMine ? "right-0" : "left-0",
                        )}
                      >
                        <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-xl">
                          <EmojiPicker
                            onEmojiClick={(emojiData) =>
                              void handleReaction(message.id, emojiData.emoji)
                            }
                            autoFocusSearch={false}
                            theme={Theme.LIGHT}
                            emojiStyle={EmojiStyle.NATIVE}
                            width={300}
                            height={360}
                            previewConfig={{ showPreview: false }}
                          />
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>
        ) : null}

        {messages.length === 0 && !history.isLoading ? (
          <div className="mx-auto mt-8 max-w-md">
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-blue-100 bg-white px-4 py-3 text-xs text-muted-foreground shadow-sm">
              <Sparkles className="size-4 text-primary" aria-hidden="true" />
              {isGroup
                ? `Start the conversation in ${title}.`
                : `Say hello to ${selectedChatUser.name}!`}
            </div>
          </div>
        ) : null}
      </div>

      <div className="relative border-t border-border bg-white px-3 py-3 sm:px-5">
        <div className="mx-auto flex max-w-3xl items-end gap-2">
          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={handleInput}
            onKeyDown={handleKeyDown}
            placeholder="Write a message…"
            className="max-h-36 min-h-11 flex-1 resize-none overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground focus:border-blue-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 scrollbar-subtle"
          />
          <div ref={composerEmojiPickerRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setShowEmojiPicker((current) => !current)}
              className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Pick an emoji"
            >
              <Smile className="size-5" />
            </button>
            {showEmojiPicker ? (
              <div className="absolute bottom-full right-0 z-40 mb-2 max-w-[min(320px,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-border shadow-xl">
                <EmojiPicker
                  onEmojiClick={handleEmojiSelect}
                  emojiStyle={EmojiStyle.NATIVE}
                  theme={Theme.LIGHT}
                  height={320}
                  width={320}
                />
              </div>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => void handleSend()}
            disabled={!input.trim() || isSending}
            aria-label="Send message"
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {isSending ? (
              <Spinner className="size-4" />
            ) : (
              <SendHorizonal className="size-4" />
            )}
          </button>
        </div>
      </div>

      {showGroupManager ? (
        <GroupManagerDialog
          mode="manage"
          currentUserId={user.id}
          conversationId={conversationId ?? undefined}
          group={selectedChatUser.group ?? undefined}
          members={groupMembers}
          onClose={() => setShowGroupManager(false)}
          onUpdated={handleGroupUpdated}
        />
      ) : null}
    </section>
  );
}
