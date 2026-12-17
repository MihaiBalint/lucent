"use client";

import { useRef, useState } from "react";
import { ChatActionsMenu } from "@/components/chat-actions-menu";

function Mini({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <path d={d} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ThreadActions({
  threadId,
  title,
  pinned,
  layoutLabel,
  onShare,
  onExportMarkdown,
  onExportJson,
  onRename,
  onPin,
  onLayout,
  onDelete,
}: {
  threadId: string;
  title: string;
  pinned: boolean;
  layoutLabel: string;
  onShare: (threadId: string, opener: HTMLElement) => void;
  onExportMarkdown: (threadId: string) => void;
  onExportJson: (threadId: string) => void;
  onRename: (threadId: string, title: string) => void;
  onPin: (threadId: string) => void;
  onLayout: (threadId: string) => void;
  onDelete: (threadId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  return (
    <div className="thread-actions" data-thread-id={threadId}>
      <button type="button" className="is-icon" aria-label={`Share ${title}`} title="Share" onClick={(event) => onShare(threadId, event.currentTarget)}>
        <Mini d="M4 8.5v4h8v-4M8 2.5v7M5.5 5 8 2.5 10.5 5" />
      </button>
      <button type="button" className="is-icon" aria-label={`Export ${title}`} title="Export Markdown" onClick={() => onExportMarkdown(threadId)}>
        <Mini d="M3.5 2.5h6l3 3v8h-9zM9.5 2.5v3h3M5 9h6M5 11.5h4" />
      </button>
      <button
        ref={buttonRef}
        type="button"
        className="is-menu"
        aria-label={`More actions for ${title}`}
        aria-haspopup="menu"
        aria-expanded={open}
        title="More"
        onClick={() => setOpen((value) => !value)}
      >
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
          <circle cx="3.5" cy="8" r="1.15" fill="currentColor" />
          <circle cx="8" cy="8" r="1.15" fill="currentColor" />
          <circle cx="12.5" cy="8" r="1.15" fill="currentColor" />
        </svg>
      </button>
      <ChatActionsMenu
        open={open}
        title={title}
        pinned={pinned}
        layoutLabel={layoutLabel}
        anchorRef={buttonRef}
        onOpenChange={setOpen}
        onShare={(opener) => onShare(threadId, opener)}
        onExportMarkdown={() => onExportMarkdown(threadId)}
        onExportJson={() => onExportJson(threadId)}
        onRename={(next) => onRename(threadId, next)}
        onPin={() => onPin(threadId)}
        onLayout={() => onLayout(threadId)}
        onDelete={() => onDelete(threadId)}
      />
    </div>
  );
}
