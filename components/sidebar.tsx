"use client";

import { useEffect, useMemo, useState, type PointerEvent } from "react";
import { IconPin, IconPlus, IconSearch, LogoMark } from "@/components/icons";
import { useModLabel } from "@/components/use-mod-label";
import { cx } from "@/lib/cx";
import { groupThreads } from "@/lib/tree";
import type { Thread } from "@/lib/types";

export function Sidebar({
  threads,
  activeId,
  collapsed,
  mobileOpen,
  onSelect,
  onOpenWindow,
  onNew,
  onRename,
  onPin,
  onDelete,
  onToggleTheme,
  themeLabel,
  onOpenSettings,
  onOpenPalette,
  onResizeStart,
}: {
  threads: Thread[];
  activeId: string | null;
  collapsed: boolean;
  mobileOpen: boolean;
  onSelect: (id: string) => void;
  onOpenWindow: (id: string) => void;
  onNew: () => void;
  onRename: (id: string, title: string) => void;
  onPin: (id: string) => void;
  onDelete: (id: string) => void;
  onToggleTheme: () => void;
  themeLabel: string;
  onOpenSettings: () => void;
  onOpenPalette: () => void;
  onResizeStart: (event: PointerEvent<HTMLDivElement>) => void;
}) {
  const mod = useModLabel();
  const [query, setQuery] = useState("");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter((thread) => `${thread.title}\n${thread.searchBlob ?? ""}`.toLowerCase().includes(q));
  }, [query, threads]);
  const groups = useMemo(() => groupThreads(filtered), [filtered]);

  useEffect(() => {
    if (!menuId) return;
    const close = () => setMenuId(null);
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, [menuId]);

  return (
    <aside className={cx("sidebar", collapsed && "is-collapsed", mobileOpen && "is-mobile-open")} aria-label="Conversations">
      <div className="sidebar-inner">
        <div className="sidebar-top">
          <div className="brand">
            <LogoMark className="h-7 w-7 text-accent" />
            <span>Lucent</span>
          </div>
          <button type="button" className="icon-button" onClick={onNew} aria-label="Start a new chat">
            <IconPlus />
          </button>
        </div>
        <label className="search-field">
          <IconSearch />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search threads"
            aria-label="Search threads"
          />
          <button type="button" className="kbd-button" aria-label="Open command palette" onClick={onOpenPalette}>
            {mod} K
          </button>
        </label>
        <button type="button" className="new-chat" onClick={onNew}>
          <IconPlus />
          New chat
        </button>
        <div className="thread-scroll">
          {groups.length === 0 && <p className="empty-copy">No threads match that search.</p>}
          {groups.map((group) => (
            <section key={group.label}>
              <h2>{group.label}</h2>
              <ul>
                {group.items.map((thread) => (
                  <li key={thread.id}>
                    {editingId === thread.id ? (
                      <form
                        onSubmit={(event) => {
                          event.preventDefault();
                          onRename(thread.id, draft);
                          setEditingId(null);
                        }}
                      >
                        <input
                          autoFocus
                          aria-label="Thread title"
                          value={draft}
                          onChange={(event) => setDraft(event.target.value)}
                          onBlur={() => {
                            onRename(thread.id, draft);
                            setEditingId(null);
                          }}
                        />
                      </form>
                    ) : (
                      <div className={cx("thread-row", activeId === thread.id && "is-active")}>
                        <button
                          type="button"
                          className="thread-select"
                          onClick={(event) => {
                            if (event.shiftKey) onDelete(thread.id);
                            else if (event.metaKey || event.ctrlKey) onOpenWindow(thread.id);
                            else onSelect(thread.id);
                          }}
                          onDoubleClick={() => {
                            setEditingId(thread.id);
                            setDraft(thread.title);
                          }}
                          title={`${mod}-click opens in a window`}
                          onKeyDown={(event) => {
                            if (event.key === "p") onPin(thread.id);
                            if (event.key === "r") {
                              setEditingId(thread.id);
                              setDraft(thread.title);
                            }
                            if (event.key === "Backspace" || event.key === "Delete") {
                              event.preventDefault();
                              setMenuId(thread.id);
                              setConfirmId(thread.id);
                            }
                          }}
                        >
                          {thread.pinned && <IconPin filled />}
                          <span>{thread.title}</span>
                          {thread.temporary && <em>Temp</em>}
                        </button>
                        <button
                          type="button"
                          className="thread-more"
                          aria-label={`Actions for ${thread.title}`}
                          onClick={(event) => {
                            event.stopPropagation();
                            setMenuId((current) => (current === thread.id ? null : thread.id));
                            setConfirmId(null);
                          }}
                        >
                          ···
                        </button>
                        {menuId === thread.id && (
                          <div className="thread-menu" role="menu" onClick={(event) => event.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => {
                                onOpenWindow(thread.id);
                                setMenuId(null);
                              }}
                            >
                              Open in window
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onPin(thread.id);
                                setMenuId(null);
                              }}
                            >
                              {thread.pinned ? "Unpin" : "Pin"}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(thread.id);
                                setDraft(thread.title);
                                setMenuId(null);
                              }}
                            >
                              Rename
                            </button>
                            {confirmId === thread.id ? (
                              <button type="button" className="danger" onClick={() => onDelete(thread.id)}>
                                Confirm delete
                              </button>
                            ) : (
                              <button type="button" className="danger" onClick={() => setConfirmId(thread.id)}>
                                Delete
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <div className="sidebar-foot">
          <button type="button" aria-label={`Theme: ${themeLabel}. Activate to change it.`} onClick={onToggleTheme}>
            {themeLabel}
          </button>
          <button type="button" onClick={onOpenSettings}>
            Settings
          </button>
        </div>
      </div>
      <div className="resize-handle" onPointerDown={onResizeStart} role="separator" aria-orientation="vertical" aria-label="Resize sidebar" />
    </aside>
  );
}
