"use client";

import { useEffect, useId, useRef, useState } from "react";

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
  placed,
  onShare,
  onExportMarkdown,
  onExportJson,
  onRename,
  onOpenPane,
  onOpenWindow,
}: {
  threadId: string;
  title: string;
  placed: "pane" | "window";
  onShare: (threadId: string, opener: HTMLElement) => void;
  onExportMarkdown: (threadId: string) => void;
  onExportJson: (threadId: string) => void;
  onRename: (threadId: string, title: string) => void;
  onOpenPane: (threadId: string) => void;
  onOpenWindow: (threadId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState(title);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  function opener(fallback: HTMLElement) {
    return rootRef.current?.querySelector<HTMLElement>("[data-menu-button]") ?? fallback;
  }

  return (
    <div className="thread-actions" ref={rootRef} data-thread-id={threadId}>
      <button
        type="button"
        className="is-icon"
        aria-label={`Share ${title}`}
        title="Share"
        onClick={(event) => onShare(threadId, event.currentTarget)}
      >
        <Mini d="M4 8.5v4h8v-4M8 2.5v7M5.5 5 8 2.5 10.5 5" />
      </button>
      <button
        type="button"
        className="is-icon"
        aria-label={`Export ${title}`}
        title="Export Markdown"
        onClick={() => onExportMarkdown(threadId)}
      >
        <Mini d="M3.5 2.5h6l3 3v8h-9zM9.5 2.5v3h3M5 9h6M5 11.5h4" />
      </button>
      <button
        type="button"
        className="is-menu"
        data-menu-button=""
        aria-label={`More actions for ${title}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        title="More"
        onClick={() => {
          setDraft(title);
          setRenaming(false);
          setOpen((value) => !value);
        }}
      >
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
          <circle cx="3.5" cy="8" r="1.15" fill="currentColor" />
          <circle cx="8" cy="8" r="1.15" fill="currentColor" />
          <circle cx="12.5" cy="8" r="1.15" fill="currentColor" />
        </svg>
      </button>
      {open && (
        <div className="thread-action-menu" id={menuId} role="menu">
          {renaming ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                onRename(threadId, draft);
                setOpen(false);
              }}
            >
              <input
                autoFocus
                aria-label="Thread title"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key !== "Escape") return;
                  event.preventDefault();
                  event.stopPropagation();
                  setRenaming(false);
                  setOpen(false);
                }}
              />
            </form>
          ) : (
            <>
              <button type="button" role="menuitem" className="menu-when-narrow" onClick={(event) => { onShare(threadId, opener(event.currentTarget)); setOpen(false); }}>
                Share
              </button>
              <button type="button" role="menuitem" className="menu-when-narrow" onClick={() => { onExportMarkdown(threadId); setOpen(false); }}>
                Export Markdown
              </button>
              <button type="button" role="menuitem" onClick={() => { onExportJson(threadId); setOpen(false); }}>
                Export JSON
              </button>
              <button type="button" role="menuitem" onClick={() => setRenaming(true)}>
                Rename
              </button>
              {placed === "window" ? (
                <button type="button" role="menuitem" onClick={() => { onOpenPane(threadId); setOpen(false); }}>
                  Open in pane
                </button>
              ) : (
                <button type="button" role="menuitem" onClick={() => { onOpenWindow(threadId); setOpen(false); }}>
                  Open in window
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
