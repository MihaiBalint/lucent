"use client";

import { useLayoutEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import { ChatPane } from "@/components/chat-pane";
import { ThreadActions } from "@/components/thread-actions";
import { CloseGlyph, TitleBar } from "@/components/window-chrome";
import { layoutActionLabel } from "@/lib/menu";
import { focusComposerCaret, isInteractiveTarget, selectionTextWithin, shouldFocusWindowComposer } from "@/lib/focus";
import type { DraftFile } from "@/components/use-chat";
import type { Message, ProviderFlags, Thread } from "@/lib/types";
import { resizeBy, type ChatWindow, type ResizeEdge, type StageSize, type WindowRect } from "@/lib/windows";

const EDGES: ResizeEdge[] = ["n", "s", "e", "w", "ne", "nw", "se", "sw"];

function Glyph({ kind }: { kind: "max" | "restore" }) {
  const paths = {
    max: "M3.5 3.5h9v9h-9z",
    restore: "M5 5.5h7.5V13H5zM3.5 3.5H11V6",
  };
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <path d={paths[kind]} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function FloatingWindow({
  win,
  title,
  stage,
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
  onFocus,
  onMove,
  onMaximize,
  onClose,
  pinned,
  onPin,
  onDelete,
  onShare,
  onExportMarkdown,
  onExportJson,
  onRename,
  onOpenPane,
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
}: {
  win: ChatWindow;
  title: string;
  stage: StageSize;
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
  onFocus: () => void;
  onMove: (rect: WindowRect) => void;
  onMaximize: () => void;
  onClose: () => void;
  pinned: boolean;
  onPin: (threadId: string) => void;
  onDelete: (threadId: string) => void;
  onShare: (threadId: string, opener: HTMLElement) => void;
  onExportMarkdown: (threadId: string) => void;
  onExportJson: (threadId: string) => void;
  onRename: (threadId: string, title: string) => void;
  onOpenPane: (threadId: string) => void;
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
}) {
  const frameRef = useRef<HTMLElement>(null);
  const live = useRef<WindowRect | null>(null);
  const gesture = useRef<{ pointerType: string; interactive: boolean; blocked: boolean } | null>(null);

  useLayoutEffect(() => {
    const node = frameRef.current;
    if (!node) return;
    const rect = live.current ?? win;
    node.style.transform = `translate3d(${rect.x}px, ${rect.y}px, 0)`;
    node.style.width = `${rect.width}px`;
    node.style.height = `${rect.height}px`;
  });

  function track(event: ReactPointerEvent, onFrame: (pointer: PointerEvent) => void, onEnd: () => void) {
    const node = frameRef.current;
    if (!node) return;
    event.preventDefault();
    node.setPointerCapture(event.pointerId);
    const move = (pointer: PointerEvent) => onFrame(pointer);
    const up = () => {
      node.removeEventListener("pointermove", move);
      node.removeEventListener("pointerup", up);
      node.removeEventListener("pointercancel", up);
      onEnd();
    };
    node.addEventListener("pointermove", move);
    node.addEventListener("pointerup", up);
    node.addEventListener("pointercancel", up);
  }

  function onTitleDown(event: ReactPointerEvent) {
    if (event.button !== 0 || (event.target as HTMLElement).closest("button, .thread-actions, .thread-action-menu")) return;
    onFocus();
    const node = frameRef.current;
    if (!node) return;
    const origin = { x: win.x, y: win.y, width: win.width, height: win.height };
    const startX = event.clientX;
    const startY = event.clientY;
    let dragging = false;
    const move = (pointer: PointerEvent) => {
      const distance = Math.abs(pointer.clientX - startX) + Math.abs(pointer.clientY - startY);
      if (!dragging) {
        if (distance < 4) return;
        dragging = true;
        node.setPointerCapture(pointer.pointerId);
      }
      const clampedX = Math.min(Math.max(0, origin.x + pointer.clientX - startX), Math.max(0, stage.width - origin.width));
      const clampedY = Math.min(Math.max(0, origin.y + pointer.clientY - startY), Math.max(0, stage.height - origin.height));
      paint({ ...origin, x: clampedX, y: clampedY });
    };
    const up = () => {
      node.removeEventListener("pointermove", move);
      node.removeEventListener("pointerup", up);
      node.removeEventListener("pointercancel", up);
      if (!dragging) return;
      const rect = live.current;
      live.current = null;
      if (rect) onMove(rect);
    };
    node.addEventListener("pointermove", move);
    node.addEventListener("pointerup", up);
    node.addEventListener("pointercancel", up);
  }

  function paint(rect: WindowRect) {
    live.current = rect;
    const node = frameRef.current;
    if (!node) return;
    node.style.transform = `translate3d(${rect.x}px, ${rect.y}px, 0)`;
    node.style.width = `${rect.width}px`;
    node.style.height = `${rect.height}px`;
  }

  function onResizeDown(edge: ResizeEdge, event: ReactPointerEvent) {
    event.stopPropagation();
    onFocus();
    const origin = { x: win.x, y: win.y, width: win.width, height: win.height };
    const startX = event.clientX;
    const startY = event.clientY;
    track(
      event,
      (pointer) => {
        paint(resizeBy(origin, edge, pointer.clientX - startX, pointer.clientY - startY, stage));
      },
      () => {
        const rect = live.current;
        live.current = null;
        if (rect) onMove(rect);
      },
    );
  }

  return (
    <section
      ref={frameRef}
      className="chat-window"
      style={{ zIndex: 30 + win.z }}
      data-window-id={win.threadId}
      role="region"
      aria-label={title}
      onPointerDown={(event) => {
        onFocus();
        gesture.current = {
          pointerType: event.pointerType,
          interactive: isInteractiveTarget(event.target),
          blocked: document.querySelector(".overlay, [role='menu']") !== null,
        };
      }}
      onPointerUp={() => {
        const pending = gesture.current;
        gesture.current = null;
        if (!pending) return;
        const threadId = win.threadId;
        const root = frameRef.current;
        requestAnimationFrame(() => {
          if (!shouldFocusWindowComposer({
            viewportWidth: window.innerWidth,
            pointerType: pending.pointerType,
            dialogOpen: pending.blocked,
            menuOpen: false,
            interactive: pending.interactive,
            selection: selectionTextWithin(root),
            reason: "pointer",
          })) return;
          const field = document.getElementById(`composer-${threadId}`);
          if (field instanceof HTMLTextAreaElement) focusComposerCaret(field);
        });
      }}
    >
      {EDGES.map((edge) => (
        <div
          key={edge}
          className={`window-resize ${edge}`}
          onPointerDown={(event) => onResizeDown(edge, event)}
        />
      ))}
      <TitleBar
        title={title}
        onPointerDown={onTitleDown}
        onDoubleClick={(event) => {
          if ((event.target as HTMLElement).closest("button, .thread-actions")) return;
          onMaximize();
        }}
      >
        <div className="title-actions">
          <ThreadActions
            threadId={win.threadId}
            title={title}
            pinned={pinned}
            layoutLabel={layoutActionLabel("window", "floating")}
            onShare={onShare}
            onExportMarkdown={onExportMarkdown}
            onExportJson={onExportJson}
            onRename={onRename}
            onPin={onPin}
            onLayout={() => onOpenPane(win.threadId)}
            onDelete={onDelete}
          />
          <WindowControls mode="floating" onMaximize={onMaximize} onClose={onClose} />
        </div>
      </TitleBar>
      <ChatPane
        thread={thread}
        messages={messages}
        allMessages={allMessages}
        siblings={siblings}
        providers={providers}
        favorites={favorites}
        drafts={drafts}
        fileError={fileError}
        enterToSend={enterToSend}
        searchEnabled={searchEnabled}
        inputId={`composer-${win.threadId}`}
        onRetry={onRetry}
        onEdit={onEdit}
        onBranch={onBranch}
        onCopy={onCopy}
        onModel={onModel}
        onToggleFavorite={onToggleFavorite}
        onSearch={onSearch}
        onAttach={onAttach}
        onRemove={onRemove}
        onSend={onSend}
        onStop={onStop}
        onPrompt={onSend}
      />
    </section>
  );
}

export function WindowControls({
  mode,
  onMaximize,
  onClose,
}: {
  mode: "maximized" | "floating";
  onMaximize: () => void;
  onClose: () => void;
}) {
  return (
    <div className="window-controls">
      <button type="button" aria-label={mode === "maximized" ? "Restore down" : "Maximize"} onClick={onMaximize}>
        <Glyph kind={mode === "maximized" ? "restore" : "max"} />
      </button>
      <button type="button" className="is-close" aria-label="Close window" onClick={onClose}>
        <CloseGlyph />
      </button>
    </div>
  );
}
