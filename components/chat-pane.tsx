"use client";

import { Composer } from "@/components/composer";
import { EmptyState, Transcript } from "@/components/thread-view";
import type { DraftFile } from "@/components/use-chat";
import { pathToLeaf } from "@/lib/tree";
import type { Message, ProviderFlags, Thread } from "@/lib/types";

export function messagesFor(messages: Message[], thread: Thread | null) {
  if (!thread) return [];
  return pathToLeaf(
    messages.filter((message) => message.threadId === thread.id),
    thread.leafId,
  );
}

export function threadIsStreaming(messages: Message[], threadId: string | null) {
  if (!threadId) return false;
  return messages.some((message) => message.threadId === threadId && message.status === "streaming");
}

export function ChatPane({
  thread,
  messages,
  allMessages,
  siblings,
  providers,
  favorites,
  drafts,
  fileError,
  enterToSend,
  searchEnabled,
  autoFocus,
  inputId,
  onRetry,
  onEdit,
  onBranch,
  onCopy,
  onModel,
  onToggleFavorite,
  onSearch,
  onAttach,
  onRemove,
  onSend,
  onStop,
  onPrompt,
}: {
  thread: Thread | null;
  messages: Message[];
  allMessages: Message[];
  siblings: (id: string) => string[];
  providers: ProviderFlags | null;
  favorites: string[];
  drafts: DraftFile[];
  fileError: string;
  enterToSend: boolean;
  searchEnabled: boolean;
  autoFocus?: boolean;
  inputId: string;
  onRetry: (id: string) => void;
  onEdit: (id: string, text: string) => void;
  onBranch: (id: string, direction: -1 | 1) => void;
  onCopy: (text: string) => void;
  onModel: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onSearch: () => void;
  onAttach: (files: File[]) => void;
  onRemove: (id: string) => void;
  onSend: (text: string) => void;
  onStop: () => void;
  onPrompt: (text: string) => void;
}) {
  const streaming = threadIsStreaming(allMessages, thread?.id ?? null);
  return (
    <>
      {thread ? (
        <Transcript
          messages={messages}
          streaming={streaming}
          siblings={siblings}
          onRetry={onRetry}
          onEdit={onEdit}
          onBranch={onBranch}
          onCopy={onCopy}
        />
      ) : (
        <div className="transcript">
          <EmptyState onPrompt={onPrompt} />
        </div>
      )}
      <div className="composer-wrap">
        <Composer
          modelId={thread?.modelId || ""}
          providers={providers}
          favorites={favorites}
          streaming={streaming}
          searchEnabled={searchEnabled}
          drafts={drafts}
          fileError={fileError}
          enterToSend={enterToSend}
          onModel={onModel}
          onToggleFavorite={onToggleFavorite}
          onSearch={onSearch}
          onAttach={onAttach}
          onRemove={onRemove}
          onSend={onSend}
          onStop={onStop}
          autoFocus={autoFocus}
          inputId={inputId}
        />
      </div>
    </>
  );
}
