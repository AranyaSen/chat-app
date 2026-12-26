import { useMemo, useState } from "react";
import { Check, LoaderCircle, Search, UserMinus, X } from "lucide-react";
import { toast } from "sonner";
import { useDebounce } from "@/hooks/useDebounce";
import { useUserSearch } from "@/features/user/hooks/useUserSearch";
import { conversationApi } from "@/features/conversations/api/conversation.api";
import { getErrorMessage } from "@/lib/utils/getErrorMessage";
import type {
  ChatUser,
  ConversationDetails,
  ConversationGroup,
  GroupMember,
} from "@/features/conversations/types";
import type { UserSearchResult } from "@/features/user/types";
import { Avatar } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";

type GroupManagerDialogProps = {
  mode: "create" | "manage";
  currentUserId: string;
  conversationId?: string;
  group?: ConversationGroup;
  members?: GroupMember[];
  onClose: () => void;
  onCreated?: (details: ConversationDetails) => void;
  onUpdated?: (details: ConversationDetails) => void;
};

export function GroupManagerDialog({
  mode,
  currentUserId,
  conversationId,
  group,
  members = [],
  onClose,
  onCreated,
  onUpdated,
}: GroupManagerDialogProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [search, setSearch] = useState("");
  const [selectedUsers, setSelectedUsers] = useState<UserSearchResult[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const debouncedSearch = useDebounce(search.trim(), 250);
  const { data: searchResults, isFetching } = useUserSearch(debouncedSearch);
  const results = useMemo(
    () =>
      (searchResults?.data ?? []).filter(
        (user) =>
          user.id !== currentUserId &&
          !selectedUsers.some((selected) => selected.id === user.id) &&
          (mode !== "manage" ||
            !members.some((member) => member.user_id === user.id)),
      ),
    [currentUserId, members, mode, searchResults?.data, selectedUsers],
  );
  const isOwner = group?.created_by === currentUserId;
  const capacity = Math.max(0, (group?.max_members ?? 10) - members.length);

  const selectUser = (user: UserSearchResult) => {
    setSelectedUsers((current) =>
      current.some((selected) => selected.id === user.id)
        ? current
        : [...current, user],
    );
    setSearch("");
  };

  const updateMembers = (details: ConversationDetails) => {
    onUpdated?.(details);
    setSelectedUsers([]);
  };

  const submit = async () => {
    if (mode === "create" && (!name.trim() || selectedUsers.length === 0)) return;
    if (mode === "manage" && (selectedUsers.length === 0 || !conversationId)) return;

    setIsSaving(true);
    try {
      if (mode === "create") {
        const response = await conversationApi.createGroup({
          name: name.trim(),
          description: description.trim() || undefined,
          memberIds: selectedUsers.map((user) => user.id),
        });
        onCreated?.(response.data);
        onClose();
        return;
      }

      const response = await conversationApi.addGroupMembers(
        conversationId!,
        selectedUsers.map((user) => user.id),
      );
      updateMembers(response.data);
      setSearch("");
      toast.success("Members added");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  const removeMember = async (memberId: string) => {
    if (!conversationId) return;
    setIsSaving(true);
    try {
      const response = await conversationApi.removeGroupMember(
        conversationId,
        memberId,
      );
      updateMembers(response.data);
      toast.success("Member removed");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-3 backdrop-blur-sm sm:p-6"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="group-dialog-title"
        className="flex max-h-[min(90dvh,720px)] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-white/80 bg-white shadow-2xl shadow-slate-900/15"
      >
        <header className="flex items-start justify-between border-b border-border px-5 py-4 sm:px-6">
          <div>
            <h2
              id="group-dialog-title"
              className="text-lg font-bold tracking-tight text-foreground"
            >
              {mode === "create" ? "Create a group" : "Group members"}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {mode === "create"
                ? "Bring your people together in one conversation."
                : `${members.length} of ${group?.max_members ?? 10} members`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label="Close dialog"
          >
            <X className="size-4" />
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5 sm:p-6">
          {mode === "create" ? (
            <div className="space-y-3">
              <Input
                autoFocus
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Group name"
                aria-label="Group name"
                maxLength={80}
              />
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Description (optional)"
                aria-label="Group description"
                maxLength={300}
                rows={2}
                className="w-full resize-none rounded-xl border border-input bg-white px-3 py-2 text-sm text-foreground outline-none transition focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
          ) : null}

          {mode === "manage" && members.length > 0 ? (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Current members
              </p>
              <ul className="divide-y divide-border rounded-2xl border border-border">
                {members.map((member) => (
                  <li
                    key={member.user_id}
                    className="flex items-center gap-3 px-3 py-2.5"
                  >
                    <Avatar
                      name={member.user.name}
                      src={member.user.image}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">
                        {member.user.name}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        @{member.user.username}
                        {member.role === "OWNER" ? " · Owner" : ""}
                      </p>
                    </div>
                    {isOwner && member.user_id !== currentUserId ? (
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => void removeMember(member.user_id)}
                        className="flex size-9 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-red-50 hover:text-destructive disabled:opacity-50"
                        aria-label={`Remove ${member.user.name}`}
                        title="Remove member"
                      >
                        <UserMinus className="size-4" />
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {(mode === "create" || isOwner) && (
            <div className="space-y-3">
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {mode === "create" ? "Add people" : "Add members"}
                </p>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search by username"
                    aria-label="Search users to add"
                    className="pl-9"
                    disabled={mode === "manage" && capacity === 0}
                  />
                </div>
                {mode === "manage" && capacity === 0 ? (
                  <p className="mt-2 text-xs text-muted-foreground">
                    This group has reached its member limit.
                  </p>
                ) : null}
              </div>

              {isFetching ? (
                <p className="flex items-center gap-2 px-2 py-3 text-sm text-muted-foreground">
                  <LoaderCircle className="size-4 animate-spin" />
                  Searching people…
                </p>
              ) : results.length > 0 ? (
                <ul className="max-h-44 space-y-1 overflow-y-auto">
                  {results.map((user) => (
                    <li key={user.id}>
                      <button
                        type="button"
                        onClick={() => selectUser(user)}
                        className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-muted"
                      >
                        <Avatar name={user.name} src={user.image} size="sm" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-foreground">
                            {user.name}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            @{user.username}
                          </span>
                        </span>
                        <Check className="size-4 text-primary" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          )}

          {selectedUsers.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {selectedUsers.map((user: ChatUser) => (
                <button
                  type="button"
                  key={user.id}
                  onClick={() =>
                    setSelectedUsers((current) =>
                      current.filter((selected) => selected.id !== user.id),
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 py-1 pl-2.5 pr-1.5 text-xs font-medium text-blue-800"
                  aria-label={`Remove ${user.name} from selection`}
                >
                  {user.name}
                  <X className="size-3.5" />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <footer className="flex justify-end gap-2 border-t border-border bg-slate-50/70 px-5 py-4 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            Cancel
          </button>
          {(mode === "create" || isOwner) && (
            <button
              type="button"
              disabled={
                isSaving ||
                selectedUsers.length === 0 ||
                (mode === "create" && !name.trim()) ||
                (mode === "manage" && selectedUsers.length > capacity)
              }
              onClick={() => void submit()}
              className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSaving
                ? "Saving…"
                : mode === "create"
                  ? "Create group"
                  : "Add members"}
            </button>
          )}
        </footer>
      </section>
    </div>
  );
}
