"use client";

import { useMemo, useRef, useState, type PointerEvent } from "react";
import { ChatActionsMenu } from "@/components/chat-actions-menu";
import { IconPin, IconPlus, IconSearch, LogoMark } from "@/components/icons";
import { formatShortcut, useModLabel } from "@/components/use-mod-label";
import { cx } from "@/lib/cx";
import { layoutActionLabel } from "@/lib/menu";
import { groupThreads } from "@/lib/tree";
import type { Thread } from "@/lib/types";
import type { WindowMode } from "@/lib/windows";

export function Sidebar({
  threads,
  activeId,
  collapsed,
  mobileOpen,
  onSelect,
  windowModes = {},
  onShare,
  onExportMarkdown,
  onExportJson,
  onOpenWindow,
  onMaximize,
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
  windowModes?: Record<string, WindowMode>;
  onShare: (id: string, opener: HTMLElement) => void;
  onExportMarkdown: (id: string) => void;
  onExportJson: (id: string) => void;
  onOpenWindow: (id: string) => void;
  onMaximize: (id: string) => void;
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
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const anchors = useRef(new Map<string, { current: HTMLButtonElement | null }>());
  function anchorFor(id: string) {
    let ref = anchors.current.get(id);
    if (!ref) {
      ref = { current: null };
      anchors.current.set(id, ref);
    }
    return ref;
  }
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter((thread) => `${thread.title}\n${thread.searchBlob ?? ""}`.toLowerCase().includes(q));
  }, [query, threads]);
  const groups = useMemo(() => groupThreads(filtered), [filtered]);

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
            {formatShortcut(mod, "K")}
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
                          {windowModes[thread.id] && (
                            <span className="window-mark" title="Open in a window">
                              <span className="sr-only">Open in a window</span>
                            </span>
                          )}
                        </button>
                        <button
                          type="button"
                          className="thread-more"
                          aria-label={`More actions for ${thread.title}`}
                          aria-haspopup="menu"
                          aria-expanded={menuId === thread.id}
                          ref={anchorFor(thread.id)}
                          onClick={(event) => {
                            event.stopPropagation();
                            setConfirmId(null);
                            setMenuId((current) => (current === thread.id ? null : thread.id));
                          }}
                        >
                          ···
                        </button>
                        <ChatActionsMenu
                          open={menuId === thread.id}
                          title={thread.title}
                          pinned={thread.pinned}
                          layoutLabel={layoutActionLabel("sidebar", windowModes[thread.id] ?? null)}
                          anchorRef={anchorFor(thread.id)}
                          startConfirming={confirmId === thread.id}
                          onOpenChange={(next) => {
                            if (!next) {
                              setMenuId((current) => (current === thread.id ? null : current));
                              setConfirmId((current) => (current === thread.id ? null : current));
                            }
                          }}
                          onShare={(opener) => onShare(thread.id, opener)}
                          onExportMarkdown={() => onExportMarkdown(thread.id)}
                          onExportJson={() => onExportJson(thread.id)}
                          onRename={(next) => onRename(thread.id, next)}
                          onPin={() => onPin(thread.id)}
                          onLayout={() => {
                            const label = layoutActionLabel("sidebar", windowModes[thread.id] ?? null);
                            if (label === "Maximize") onMaximize(thread.id);
                            else onOpenWindow(thread.id);
                          }}
                          onDelete={() => onDelete(thread.id)}
                        />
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
