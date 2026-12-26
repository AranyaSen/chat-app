import { MessagesSquare } from "lucide-react";
import { cn } from "@/lib/cn";

type ChatPlaceholderProps = {
  className?: string;
};

export function ChatPlaceholder({ className }: ChatPlaceholderProps) {
  return (
    <section
      className={cn(
        "flex min-h-0 min-w-0 flex-1 flex-col bg-slate-50/70",
        className,
      )}
    >
      <header className="border-b border-border bg-white px-6 py-4">
        <h2 className="text-sm font-bold tracking-tight text-foreground">
          Messages
        </h2>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Pick a conversation to get started
        </p>
      </header>

      <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
        <div className="flex size-14 items-center justify-center rounded-2xl border border-blue-100 bg-white text-primary shadow-sm">
          <MessagesSquare className="size-6" aria-hidden="true" />
        </div>
        <h3 className="mt-4 text-xl font-bold tracking-tight text-foreground">
          Choose a conversation
        </h3>
        <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted-foreground">
          Select a chat from the list, or search for someone by username to
          start a new conversation.
        </p>
      </div>
    </section>
  );
}
