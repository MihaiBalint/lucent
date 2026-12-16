"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { MessageBody } from "@/components/message-body";
import { getBlob } from "@/lib/db";
import { formatTiming } from "@/lib/ids";
import { modelById } from "@/lib/models";
import type { AttachmentMeta, Message } from "@/lib/types";

const SUGGESTIONS = [
  "Show me every rich block you can render.",
  "Plot a chart of weekly focus time for two people.",
  "Draw a mermaid diagram of a chat request.",
  "Build a small 3D scene with a cube and a sphere.",
];

export function EmptyState({ onPrompt }: { onPrompt: (text: string) => void }) {
  return (
    <div className="empty-state">
      <p className="eyebrow">Lucent</p>
      <h1>What should we explore?</h1>
      <div className="suggestion-grid">
        {SUGGESTIONS.map((prompt) => (
          <button key={prompt} type="button" onClick={() => onPrompt(prompt)}>
            {prompt}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Transcript({
  messages,
  streaming,
  siblings,
  onRetry,
  onEdit,
  onBranch,
  onCopy,
}: {
  messages: Message[];
  streaming: boolean;
  siblings: (id: string) => string[];
  onRetry: (id: string) => void;
  onEdit: (id: string, text: string) => void;
  onBranch: (id: string, direction: -1 | 1) => void;
  onCopy: (text: string) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);

  useLayoutEffect(() => {
    const node = scroller.current;
    if (!node || !stick.current) return;
    node.scrollTop = node.scrollHeight;
  }, [messages]);

  return (
    <div
      className="transcript"
      ref={scroller}
      onScroll={(event) => {
        const node = event.currentTarget;
        stick.current = node.scrollHeight - node.scrollTop - node.clientHeight < 80;
      }}
    >
      <div className="column">
        {messages.map((message) => (
          <MessageRow
            key={message.id}
            message={message}
            streaming={streaming && message.status === "streaming"}
            siblings={siblings(message.id)}
            onRetry={onRetry}
            onEdit={onEdit}
            onBranch={onBranch}
            onCopy={onCopy}
          />
        ))}
      </div>
    </div>
  );
}

function MessageRow({
  message,
  streaming,
  siblings,
  onRetry,
  onEdit,
  onBranch,
  onCopy,
}: {
  message: Message;
  streaming: boolean;
  siblings: string[];
  onRetry: (id: string) => void;
  onEdit: (id: string, text: string) => void;
  onBranch: (id: string, direction: -1 | 1) => void;
  onCopy: (text: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.content);
  const index = siblings.indexOf(message.id);
  const timing = formatTiming(message.startedAt, message.firstTokenAt, message.completedAt);

  if (message.role === "user") {
    return (
      <article className="message message-user">
        {message.attachments && message.attachments.length > 0 && <AttachmentList items={message.attachments} />}
        {editing ? (
          <form
            className="edit-form"
            onSubmit={(event) => {
              event.preventDefault();
              onEdit(message.id, draft);
              setEditing(false);
            }}
          >
            <textarea value={draft} onChange={(event) => setDraft(event.target.value)} aria-label="Edit message" />
            <div>
              <button type="button" onClick={() => setEditing(false)}>
                Cancel
              </button>
              <button type="submit">Save and branch</button>
            </div>
          </form>
        ) : (
          <div className="user-bubble">{message.content}</div>
        )}
        <div className="message-actions">
          <button type="button" onClick={() => onCopy(message.content)}>
            Copy
          </button>
          <button type="button" onClick={() => setEditing(true)}>
            Edit
          </button>
          <BranchNav index={index} total={siblings.length} onBranch={(direction) => onBranch(message.id, direction)} />
        </div>
      </article>
    );
  }

  return (
    <article className="message message-assistant">
      {streaming && !message.content.trim() && <p className="message-note">Writing…</p>}
      <MessageBody content={message.content} streaming={streaming} />
      {message.status === "error" && <p className="message-error">{message.error || "The reply failed."}</p>}
      {message.status === "stopped" && <p className="message-note">Stopped</p>}
      {message.notice && <p className="message-note">{message.notice}</p>}
      <div className="message-actions">
        <button type="button" onClick={() => onCopy(message.content)} disabled={!message.content}>
          Copy
        </button>
        <button type="button" onClick={() => onRetry(message.id)} disabled={streaming}>
          Retry
        </button>
        <BranchNav index={index} total={siblings.length} onBranch={(direction) => onBranch(message.id, direction)} />
        <span className="spacer" />
        <span className="timing">{modelById(message.modelId).name}{timing ? ` · ${timing}` : ""}</span>
      </div>
    </article>
  );
}

function BranchNav({ index, total, onBranch }: { index: number; total: number; onBranch: (direction: -1 | 1) => void }) {
  if (total < 2 || index < 0) return null;
  return (
    <span className="branch-nav">
      <button type="button" aria-label="Previous branch" disabled={index === 0} onClick={() => onBranch(-1)}>
        ‹
      </button>
      <span>
        {index + 1} / {total}
      </span>
      <button type="button" aria-label="Next branch" disabled={index === total - 1} onClick={() => onBranch(1)}>
        ›
      </button>
    </span>
  );
}

function AttachmentList({ items }: { items: AttachmentMeta[] }) {
  return (
    <div className="attachment-list">
      {items.map((item) => (
        <AttachmentChip key={item.id} item={item} />
      ))}
    </div>
  );
}

function AttachmentChip({ item }: { item: AttachmentMeta }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!item.mime.startsWith("image/")) return;
    let objectUrl = "";
    let cancel = false;
    void getBlob(item.id).then((blob) => {
      if (!blob || cancel) return;
      objectUrl = URL.createObjectURL(new Blob([blob.data], { type: blob.mime }));
      setUrl(objectUrl);
    });
    return () => {
      cancel = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [item.id, item.mime]);
  if (url) return <img src={url} alt={item.name} />;
  return <span className="file-chip">{item.name}</span>;
}
