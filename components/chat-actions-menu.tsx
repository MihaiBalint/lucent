"use client";

import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { createPortal } from "react-dom";
import { chatMenuModel, menuTypeaheadIndex, placeMenu } from "@/lib/menu";
import { cx } from "@/lib/cx";

export function ChatActionsMenu({
  open,
  title,
  pinned,
  layoutLabel,
  anchorRef,
  startConfirming = false,
  onOpenChange,
  onShare,
  onExportMarkdown,
  onExportJson,
  onRename,
  onPin,
  onLayout,
  onDelete,
}: {
  open: boolean;
  title: string;
  pinned: boolean;
  layoutLabel: string;
  anchorRef: RefObject<HTMLElement | null>;
  startConfirming?: boolean;
  onOpenChange: (open: boolean) => void;
  onShare: (opener: HTMLElement) => void;
  onExportMarkdown: () => void;
  onExportJson: () => void;
  onRename: (title: string) => void;
  onPin: () => void;
  onLayout: () => void;
  onDelete: () => void;
}) {
  const menuRef = useRef<HTMLDivElement>(null);
  const buffer = useRef("");
  const bufferTimer = useRef(0);
  const [confirming, setConfirming] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState(title);
  const onOpenChangeRef = useRef(onOpenChange);
  onOpenChangeRef.current = onOpenChange;

  function restoreFocus() {
    const anchor = anchorRef.current;
    if (anchor && document.contains(anchor)) anchor.focus();
  }

  function close(restore: boolean) {
    onOpenChangeRef.current(false);
    if (restore) restoreFocus();
  }

  useEffect(() => {
    if (!open) {
      setConfirming(false);
      setRenaming(false);
      return;
    }
    setDraft(title);
    setConfirming(startConfirming);
    setRenaming(false);
  }, [open, startConfirming, title]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (menuRef.current?.contains(target) || anchorRef.current?.contains(target)) return;
      onOpenChangeRef.current(false);
      const anchor = anchorRef.current;
      if (anchor && document.contains(anchor)) anchor.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [anchorRef, open]);

  useLayoutEffect(() => {
    if (!open) return;
    const menu = menuRef.current;
    const anchor = anchorRef.current;
    if (!menu || !anchor) return;
    const anchorBox = anchor.getBoundingClientRect();
    const frameNode = anchor.closest(".chat-window, .sidebar, .main-panel");
    const frameBox = frameNode?.getBoundingClientRect();
    const visual = window.visualViewport;
    const viewport = {
      x: visual?.offsetLeft ?? 0,
      y: visual?.offsetTop ?? 0,
      width: visual?.width ?? window.innerWidth,
      height: visual?.height ?? window.innerHeight,
    };
    const frame = frameBox
      ? { x: frameBox.left, y: frameBox.top, width: frameBox.width, height: frameBox.height }
      : viewport;
    const next = placeMenu(
      { x: anchorBox.left, y: anchorBox.top, width: anchorBox.width, height: anchorBox.height },
      { width: menu.offsetWidth, height: menu.offsetHeight },
      frame,
      viewport,
    );
    menu.style.top = `${next.top}px`;
    menu.style.left = `${next.left}px`;
    menu.style.visibility = "visible";
    if (renaming) return;
    if (confirming) {
      menu.querySelector<HTMLElement>("[data-action='delete']")?.focus();
      return;
    }
    if (!menu.contains(document.activeElement)) menu.querySelector<HTMLElement>("[role='menuitem']")?.focus();
  }, [anchorRef, confirming, layoutLabel, open, pinned, renaming]);

  if (!open || typeof document === "undefined") return null;

  const entries = chatMenuModel({ pinned, layoutLabel, confirming });
  function run(id: (typeof entries)[number]["id"], opener: HTMLElement) {
    if (id === "share") {
      close(false);
      onShare(opener);
      return;
    }
    if (id === "export-markdown") {
      close(true);
      onExportMarkdown();
      return;
    }
    if (id === "export-json") {
      close(true);
      onExportJson();
      return;
    }
    if (id === "rename") {
      setRenaming(true);
      setDraft(title);
      return;
    }
    if (id === "pin") {
      close(true);
      onPin();
      return;
    }
    if (id === "layout") {
      close(false);
      onLayout();
      return;
    }
    if (!confirming) {
      setConfirming(true);
      return;
    }
    close(false);
    onDelete();
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const items = [...(menuRef.current?.querySelectorAll<HTMLElement>("[role='menuitem']") ?? [])];
    const current = Math.max(0, items.indexOf(document.activeElement as HTMLElement));
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close(true);
      return;
    }
    if (event.target instanceof HTMLInputElement) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Home" || event.key === "End") {
      event.preventDefault();
      event.stopPropagation();
      const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : event.key === "ArrowDown" ? current + 1 : current - 1;
      items[(next + items.length) % items.length]?.focus();
      return;
    }
    if (event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      event.stopPropagation();
      buffer.current = `${buffer.current}${event.key}`.slice(-20);
      window.clearTimeout(bufferTimer.current);
      bufferTimer.current = window.setTimeout(() => {
        buffer.current = "";
      }, 500);
      const index = menuTypeaheadIndex(items.map((item) => item.textContent ?? ""), buffer.current, current);
      items[index]?.focus();
    }
  }

  return createPortal(
    <div
      ref={menuRef}
      className="chat-menu"
      role="menu"
      aria-label={`Actions for ${title}`}
      style={{ visibility: "hidden" }}
      onKeyDown={onKeyDown}
      onPointerDown={(event) => event.stopPropagation()}
    >
      {renaming ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            close(true);
            onRename(draft);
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
              close(true);
            }}
          />
        </form>
      ) : (
        entries.map((entry, index) => (
          <span key={entry.id} className="chat-menu-slot">
            {index > 0 && entries[index - 1]?.group !== entry.group && <span role="separator" />}
            <button
              type="button"
              role="menuitem"
              data-action={entry.id}
              className={cx(entry.danger && "is-danger")}
              onClick={(event) => run(entry.id, anchorRef.current ?? event.currentTarget)}
            >
              {entry.label}
            </button>
          </span>
        ))
      )}
    </div>,
    document.body,
  );
}
