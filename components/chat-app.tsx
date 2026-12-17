"use client";

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { CommandPalette } from "@/components/command-palette";
import { DialogFrame } from "@/components/dialog-frame";
import { IconPlus, IconSidebar } from "@/components/icons";
import { SettingsDialog } from "@/components/settings-dialog";
import { Sidebar } from "@/components/sidebar";
import { ChatPane, messagesFor } from "@/components/chat-pane";
import { ThreadActions } from "@/components/thread-actions";
import { FloatingWindow, WindowControls } from "@/components/window-layer";
import { useChat } from "@/components/use-chat";
import { cx } from "@/lib/cx";
import { composerDomId, focusComposerCaret, isInteractiveTarget, selectionTextWithin, shouldFocusWindowComposer } from "@/lib/focus";
import { SHOWCASE_ID } from "@/lib/seed";
import type { ThemeSetting } from "@/lib/types";
import {
  bringToFront,
  closeWindow,
  emptyLayout,
  findWindow,
  floatingOf,
  maximizedOf,
  minimizeWindow,
  minimizedOf,
  openFloating,
  openMain,
  parseLayout,
  placeNewChat,
  placeWindow,
  pruneWindows,
  cascadeWindows,
  clampRect,
  type StageSize,
  type WindowLayout,
  type WindowRect,
} from "@/lib/windows";

const LAYOUT_KEY = "lucent-window-layout";

function useNarrow() {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    const apply = () => setNarrow(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);
  return narrow;
}

function useStage(ref: RefObject<HTMLElement | null>) {
  const [stage, setStage] = useState<StageSize>({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const apply = () => {
      const box = node.getBoundingClientRect();
      const width = Math.max(0, Math.round(box.width));
      const height = Math.max(0, Math.round(box.height));
      setStage((current) => (current.width === width && current.height === height ? current : { width, height }));
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref]);
  return stage;
}

export function ChatApp() {
  const chat = useChat();
  const [palette, setPalette] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [notice, setNotice] = useState("");
  const [shareLink, setShareLink] = useState<{ href: string; copied: boolean; returnFocus: HTMLElement | null } | null>(null);
  const [layout, setLayout] = useState<WindowLayout>(emptyLayout);
  const [layoutReady, setLayoutReady] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);
  const focusRequest = useRef<string | null>(null);
  const paneGesture = useRef<{ pointerType: string; interactive: boolean; blocked: boolean } | null>(null);
  const stage = useStage(frameRef);
  const stageRef = useRef(stage);
  stageRef.current = stage.width > 0 ? stage : { width: 1280, height: 800 };
  const narrow = useNarrow();

  useEffect(() => {
    const root = document.documentElement;
    const dark =
      chat.settings.theme === "dark" ||
      (chat.settings.theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    root.dataset.theme = dark ? "dark" : "light";
    root.dataset.accent = chat.settings.accent;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      if (chat.settings.theme === "system") root.dataset.theme = media.matches ? "dark" : "light";
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [chat.settings.accent, chat.settings.theme]);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem("lucent-sidebar-collapsed") === "1");
      const raw = localStorage.getItem(LAYOUT_KEY);
      if (raw) setLayout(parseLayout(JSON.parse(raw)));
    } catch {
      /* ignore private mode */
    }
    setLayoutReady(true);
  }, []);

  useEffect(() => {
    if (!layoutReady) return;
    try {
      localStorage.setItem(LAYOUT_KEY, JSON.stringify({ v: 1, placed: layout.placed, windows: layout.windows }));
    } catch {
      /* ignore */
    }
  }, [layout, layoutReady]);

  useEffect(() => {
    if (!layoutReady || !chat.booted) return;
    const ids = new Set(chat.threads.map((thread) => thread.id));
    setLayout((current) => pruneWindows(current, ids));
  }, [chat.booted, chat.threads, layoutReady]);

  useEffect(() => {
    document.title = chat.activeThread ? `${chat.activeThread.title} · Lucent` : "Lucent";
  }, [chat.activeThread]);

  function toggleSidebar() {
    if (window.matchMedia("(max-width: 767px)").matches) {
      setMobileOpen((value) => !value);
      return;
    }
    setCollapsed((value) => {
      const next = !value;
      document.documentElement.dataset.sidebar = next ? "closed" : "open";
      try {
        localStorage.setItem("lucent-sidebar-collapsed", next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  }

  function cycleTheme() {
    const order: ThemeSetting[] = ["system", "light", "dark"];
    const next = order[(order.indexOf(chat.settings.theme) + 1) % order.length];
    chat.updateSettings({ theme: next });
  }

  function requestComposer(id: string | null) {
    if (id) focusRequest.current = id;
  }

  function chooseMain(id: string) {
    chat.selectThread(id);
    setMobileOpen(false);
    setLayout((current) => (current.placed ? openMain(current, id, stageRef.current) : current));
    requestComposer(id);
  }

  function openWindow(id: string) {
    const activeId = chat.activeThread?.id ?? null;
    chat.selectThread(id);
    setMobileOpen(false);
    setLayout((current) => {
      const stageNow = stageRef.current;
      const base = !current.placed && activeId && activeId !== id ? openMain(current, activeId, stageNow) : current;
      return openFloating(base, id, stageNow);
    });
    requestComposer(id);
  }

  function startNew() {
    setLayout((current) => (current.placed ? placeNewChat(current) : current));
    chat.newChat();
    setMobileOpen(false);
  }

  function togglePane(id: string) {
    setLayout((current) => {
      const existing = findWindow(current.windows, id);
      if (!current.placed || !existing || existing.mode === "maximized") return openFloating(current, id, stageRef.current);
      return openMain(current, id, stageRef.current);
    });
    requestComposer(id);
  }

  function cycleWindows(direction: 1 | -1) {
    const ordered = [...layout.windows].sort((a, b) => a.z - b.z);
    if (!ordered.length) return;
    const currentId = chat.activeThread?.id ?? null;
    const index = ordered.findIndex((win) => win.threadId === currentId);
    const next = ordered[(Math.max(index, 0) + direction + ordered.length) % ordered.length];
    if (!next) return;
    chat.selectThread(next.threadId);
    setLayout((current) => {
      const win = findWindow(current.windows, next.threadId);
      if (!win) return current;
      if (win.mode === "maximized") return { ...current, windows: bringToFront(current.windows, next.threadId) };
      return openFloating(current, next.threadId, stageRef.current);
    });
    requestComposer(next.threadId);
  }

  function minimize(id: string) {
    setLayout((current) => minimizeWindow(findWindow(current.windows, id) ? current : openMain(current, id, stageRef.current), id));
  }

  function closeWin(id: string) {
    const remaining = [...layout.windows].filter((win) => win.threadId !== id).sort((a, b) => b.z - a.z);
    setLayout((current) => closeWindow({ ...current, placed: true }, id));
    if (chat.activeThread?.id === id) {
      if (remaining[0]) chat.selectThread(remaining[0].threadId);
      else chat.releaseThread();
    }
  }

  const maximized = maximizedOf(layout.windows);
  const floats = floatingOf(layout.windows);
  const minimized = minimizedOf(layout.windows);
  const narrowFocus = maximized ? null : floats[floats.length - 1] ?? minimized[minimized.length - 1] ?? null;
  let shownId: string | null = null;
  let paneMode: "classic" | "maximized" | "narrow" | "empty" | "desktop" = "classic";
  if (!layout.placed) {
    shownId = chat.activeThread?.id ?? null;
    paneMode = shownId ? "classic" : "empty";
  } else if (!chat.activeThread) {
    paneMode = "empty";
  } else if (maximized) {
    shownId = maximized.threadId;
    paneMode = "maximized";
  } else if (!findWindow(layout.windows, chat.activeThread.id)) {
    shownId = chat.activeThread.id;
    paneMode = "maximized";
  } else if (narrow && narrowFocus) {
    shownId = narrowFocus.threadId;
    paneMode = "narrow";
  } else {
    paneMode = "desktop";
  }

  const shownThread = shownId ? chat.threads.find((thread) => thread.id === shownId) ?? null : null;
  const paneTitle = paneMode === "desktop" ? "Desktop" : shownThread?.title ?? "New chat";

  function actionThreadId() {
    if (shownId) return shownId;
    return chat.activeThread?.id ?? floats[floats.length - 1]?.threadId ?? null;
  }

  async function copyShare(threadId: string, opener?: HTMLElement | null) {
    const thread = chat.threads.find((item) => item.id === threadId) ?? null;
    if (!thread) return;
    const leaf = messagesFor(chat.messages, thread);
    if (!leaf.some((message) => message.content.trim())) {
      setNotice("Send a message before sharing this thread.");
      return;
    }
    const href = chat.shareHref(thread.id);
    if (!href) {
      setNotice("This thread is too long for a link. Export Markdown instead.");
      return;
    }
    let copied = false;
    try {
      await navigator.clipboard.writeText(href);
      copied = true;
    } catch {
      copied = false;
    }
    setShareLink({ href, copied, returnFocus: opener ?? null });
  }

  function downloadMarkdown(threadId?: string) {
    const id = threadId ?? actionThreadId();
    const thread = id ? chat.threads.find((item) => item.id === id) ?? null : null;
    const markdown = id ? chat.markdownExport(id) : null;
    if (!thread || !markdown) return;
    download(markdown, `${slug(thread.title)}.md`, "text/markdown");
  }

  function downloadJson(threadId: string) {
    const thread = chat.threads.find((item) => item.id === threadId) ?? null;
    const json = chat.jsonExport(threadId);
    if (!thread || !json) return;
    download(json, `${slug(thread.title)}.json`, "application/json");
  }

  function downloadBackup() {
    download(JSON.stringify(chat.exportBundle(), null, 2), "lucent-history.json", "application/json");
  }

  function bindThread(id: string | null) {
    const thread = id ? chat.threads.find((item) => item.id === id) ?? null : null;
    const ownsDraft = !thread || thread.id === chat.activeThread?.id;
    return {
      thread,
      messages: messagesFor(chat.messages, thread),
      allMessages: chat.messages,
      siblings: chat.siblings,
      providers: chat.providers,
      favorites: chat.settings.favoriteModelIds,
      drafts: ownsDraft ? chat.drafts : [],
      fileError: ownsDraft ? chat.fileError : "",
      enterToSend: chat.settings.enterToSend,
      searchEnabled: thread ? Boolean(thread.search) : chat.searchEnabled,
      onRetry: (messageId: string) => void chat.retry(messageId),
      onEdit: (messageId: string, text: string) => void chat.editMessage(messageId, text),
      onBranch: chat.switchBranch,
      onCopy: (text: string) => void navigator.clipboard.writeText(text),
      onModel: (modelId: string) => {
        if (id) chat.selectThread(id);
        chat.setModel(modelId);
      },
      onToggleFavorite: (modelId: string) => {
        const has = chat.settings.favoriteModelIds.includes(modelId);
        chat.updateSettings({
          favoriteModelIds: has
            ? chat.settings.favoriteModelIds.filter((item) => item !== modelId)
            : [...chat.settings.favoriteModelIds, modelId],
        });
      },
      onSearch: () => {
        if (id) chat.selectThread(id);
        chat.toggleSearch();
      },
      onAttach: (files: File[]) => {
        if (id) chat.selectThread(id);
        void chat.addFiles(files);
      },
      onRemove: chat.removeDraft,
      onSend: (text: string) => {
        if (id) chat.selectThread(id);
        void chat.send(text);
      },
      onStop: chat.stop,
    };
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const meta = event.metaKey || event.ctrlKey;
      const target = event.target as HTMLElement | null;
      const typing = Boolean(target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable));
      if (meta && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPalette(true);
        return;
      }
      if (meta && event.shiftKey && event.key.toLowerCase() === "o") {
        event.preventDefault();
        startNew();
        return;
      }
      if (meta && event.key.toLowerCase() === "b") {
        event.preventDefault();
        toggleSidebar();
        return;
      }
      if (meta && event.key === ",") {
        event.preventDefault();
        setSettingsOpen(true);
        return;
      }
      if (meta && event.shiftKey && event.key.toLowerCase() === "e") {
        event.preventDefault();
        downloadMarkdown();
        return;
      }
      if (meta && event.shiftKey && (event.code === "BracketRight" || event.code === "BracketLeft")) {
        event.preventDefault();
        if (!palette && !settingsOpen && !shareLink) cycleWindows(event.code === "BracketRight" ? 1 : -1);
        return;
      }
      if (event.key === "Escape") {
        if (shareLink) {
          setShareLink(null);
          return;
        }
        if (palette) {
          setPalette(false);
          return;
        }
        if (settingsOpen) {
          setSettingsOpen(false);
          return;
        }
        if (mobileOpen) {
          setMobileOpen(false);
          return;
        }
        if (!typing) {
          const windowId = target?.closest("[data-window-id]")?.getAttribute("data-window-id");
          if (windowId) {
            event.preventDefault();
            setLayout((current) => minimizeWindow(current, windowId));
            return;
          }
        }
        if (chat.streaming) chat.stop();
      }
      if (typing) return;
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useLayoutEffect(() => {
    const id = focusRequest.current;
    if (!id) return;
    const paneThreadId = shownId && paneMode !== "desktop" ? shownId : null;
    if (!shouldFocusWindowComposer({
      viewportWidth: window.innerWidth,
      pointerType: "",
      dialogOpen: palette || settingsOpen || Boolean(shareLink),
      menuOpen: false,
      interactive: false,
      selection: "",
      reason: "switch",
    })) {
      focusRequest.current = null;
      return;
    }
    const field = document.getElementById(composerDomId(id, paneThreadId));
    if (!(field instanceof HTMLTextAreaElement)) return;
    focusRequest.current = null;
    focusComposerCaret(field);
  });

  const modalOpen = palette || settingsOpen || Boolean(shareLink);
  const visibleFloats = narrow
    ? []
    : floats.map((win) => (stage.width > 0 ? { ...win, ...clampRect(win, stage) } : win));
  const switcher = [...layout.windows].sort((a, b) => b.z - a.z);

  useEffect(() => {
    if (!mobileOpen) return;
    document.querySelector<HTMLElement>(".sidebar.is-mobile-open input")?.focus();
  }, [mobileOpen]);
  const themeLabel = chat.settings.theme === "dark" ? "Dark" : chat.settings.theme === "light" ? "Light" : "System";
  const paneControls = shownId && paneMode !== "empty" && paneMode !== "desktop";

  return (
    <div className="app-shell">
      <div ref={frameRef} className={cx("app-frame", modalOpen && "is-inert")} inert={modalOpen ? true : undefined}>
        <a
          className="skip-link"
          href={paneMode === "desktop" && visibleFloats.length ? `#composer-${visibleFloats[visibleFloats.length - 1]?.threadId}` : "#composer-input"}
          onClick={(event) => {
            event.preventDefault();
            const targetId = paneMode === "desktop" && visibleFloats.length ? `composer-${visibleFloats[visibleFloats.length - 1]?.threadId}` : "composer-input";
            document.getElementById(targetId)?.focus();
          }}
        >
          Skip to composer
        </a>
        {mobileOpen && <button type="button" className="backdrop" aria-label="Close sidebar" onClick={() => setMobileOpen(false)} />}
        <Sidebar
          threads={chat.threads}
          activeId={chat.activeThread?.id ?? null}
          collapsed={collapsed}
          mobileOpen={mobileOpen}
          onSelect={chooseMain}
          onOpenWindow={openWindow}
          onNew={startNew}
          onRename={(id, title) => void chat.renameThread(id, title)}
          onPin={(id) => void chat.pinThread(id)}
          onDelete={(id) => void chat.removeThread(id)}
          onToggleTheme={cycleTheme}
          themeLabel={themeLabel}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenPalette={() => {
            setMobileOpen(false);
            setPalette(true);
          }}
          onResizeStart={(event) => {
            event.preventDefault();
            const startX = event.clientX;
            const start = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--sidebar-w")) || 280;
            const move = (pointer: PointerEvent) => {
              const width = Math.min(420, Math.max(220, start + pointer.clientX - startX));
              document.documentElement.style.setProperty("--sidebar-w", `${width}px`);
            };
            const up = () => {
              window.removeEventListener("pointermove", move);
              window.removeEventListener("pointerup", up);
              const width = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--sidebar-w")) || 280;
              try {
                localStorage.setItem("lucent-sidebar-w", String(Math.round(width)));
              } catch {
                /* ignore */
              }
            };
            window.addEventListener("pointermove", move);
            window.addEventListener("pointerup", up);
          }}
        />
        <main
          className="main-panel"
          inert={mobileOpen ? true : undefined}
          onPointerDown={(event) => {
            paneGesture.current = {
              pointerType: event.pointerType,
              interactive: isInteractiveTarget(event.target),
              blocked: document.querySelector(".overlay, [role='menu']") !== null,
            };
          }}
          onPointerUp={(event) => {
            const pending = paneGesture.current;
            paneGesture.current = null;
            if (!pending || !shownId || paneMode === "desktop" || paneMode === "empty") return;
            const root = event.currentTarget;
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
              const field = document.getElementById("composer-input");
              if (field instanceof HTMLTextAreaElement) focusComposerCaret(field);
            });
          }}
        >
          <header className="topbar">
            <button type="button" className="icon-button" aria-label="Toggle sidebar" onClick={toggleSidebar}>
              <IconSidebar />
            </button>
            <div className="topbar-title">
              <strong
                onDoubleClick={() => {
                  if (shownId) togglePane(shownId);
                }}
              >
                {paneTitle}
              </strong>
              {shownThread?.temporary && <span>Temporary</span>}
              {chat.demoMode && <span>Sample data</span>}
            </div>
            {paneMode === "desktop" && (
              <div className="title-actions">
                <button type="button" className="icon-button" aria-label="New chat" title="New chat" onClick={startNew}>
                  <IconPlus />
                </button>
                {floats.length > 1 && (
                  <button
                    type="button"
                    className="icon-button"
                    aria-label="Cascade windows"
                    title="Cascade windows"
                    onClick={() => setLayout((current) => cascadeWindows(current, stageRef.current))}
                  >
                    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
                      <rect x="4" y="4" width="10" height="8" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
                      <rect x="10" y="10" width="10" height="8" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
                    </svg>
                  </button>
                )}
              </div>
            )}
            {paneControls && shownId && (
              <div className="title-actions">
                <ThreadActions
                  threadId={shownId}
                  title={shownThread?.title ?? "Chat"}
                  placed={findWindow(layout.windows, shownId)?.mode === "floating" ? "window" : "pane"}
                  onShare={(id, opener) => void copyShare(id, opener)}
                  onExportMarkdown={downloadMarkdown}
                  onExportJson={downloadJson}
                  onRename={(id, title) => void chat.renameThread(id, title)}
                  onOpenPane={chooseMain}
                  onOpenWindow={openWindow}
                />
                <WindowControls
                  mode={findWindow(layout.windows, shownId)?.mode === "floating" || findWindow(layout.windows, shownId)?.mode === "minimized" ? "floating" : "maximized"}
                  onMaximize={() => togglePane(shownId)}
                  onMinimize={() => minimize(shownId)}
                  onClose={() => closeWin(shownId)}
                />
              </div>
            )}
          </header>
          {layout.placed && switcher.length > 1 && (
            <div className="window-switcher" role="tablist" aria-label="Open chats">
              {switcher.map((win) => {
                const title = chat.threads.find((thread) => thread.id === win.threadId)?.title ?? "Chat";
                const selected = win.threadId === shownId;
                return (
                  <button
                    key={win.threadId}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    className={cx(selected && "is-on")}
                    onClick={() => chooseMain(win.threadId)}
                  >
                    {title}
                  </button>
                );
              })}
            </div>
          )}
          {chat.demoMode && (
            <p className="demo-banner">Sample data. No provider key is configured, so replies come from the built-in demo model.</p>
          )}
          {chat.storageWarning && <p className="demo-banner">Browser storage is unavailable, so threads may not survive a reload.</p>}
          {shownThread?.temporary && <p className="demo-banner">Temporary chat. This thread stays in memory until you reload.</p>}
          {notice && <p className="demo-banner">{notice}</p>}
          {paneMode === "desktop" ? (
            <div className="window-desktop">
              <p>Open chats are floating. Choose one from the sidebar to fill this pane, or restore a minimized chat below.</p>
            </div>
          ) : (
            <ChatPane
              {...bindThread(shownId)}
              inputId="composer-input"
              autoFocus={paneMode === "empty"}
              onPrompt={(text) => {
                if (shownId) chat.selectThread(shownId);
                void chat.send(text);
              }}
            />
          )}
          {!narrow && minimized.length > 0 && (
            <div className="window-dock" aria-label="Minimized chats">
              {minimized.map((win) => {
                const title = chat.threads.find((thread) => thread.id === win.threadId)?.title ?? "Chat";
                return (
                  <button key={win.threadId} type="button" aria-label={`Restore ${title}`} onClick={() => openWindow(win.threadId)}>
                    {title}
                  </button>
                );
              })}
            </div>
          )}
        </main>
        <div className="window-layer" inert={mobileOpen ? true : undefined}>
          {visibleFloats.map((win) => {
            const title = chat.threads.find((thread) => thread.id === win.threadId)?.title ?? "Chat";
            return (
              <FloatingWindow
                key={win.threadId}
                win={win}
                title={title}
                stage={stage.width > 0 ? stage : stageRef.current}
                {...bindThread(win.threadId)}
                onFocus={() => {
                  chat.selectThread(win.threadId);
                  setLayout((current) => ({ ...current, windows: bringToFront(current.windows, win.threadId) }));
                }}
                onMove={(rect: WindowRect) => setLayout((current) => placeWindow(current, win.threadId, rect, stageRef.current))}
                onShare={(id, opener) => void copyShare(id, opener)}
                onExportMarkdown={downloadMarkdown}
                onExportJson={downloadJson}
                onRename={(id, title) => void chat.renameThread(id, title)}
                onOpenPane={chooseMain}
                onMaximize={() => {
                  setLayout((current) => openMain(current, win.threadId, stageRef.current));
                  requestComposer(win.threadId);
                }}
                onMinimize={() => minimize(win.threadId)}
                onClose={() => closeWin(win.threadId)}
              />
            );
          })}
        </div>
      </div>
      {palette && (
        <CommandPalette
          threads={chat.threads}
          streaming={chat.streaming}
          onClose={() => setPalette(false)}
          onNew={startNew}
          onSelect={chooseMain}
          onToggleSidebar={toggleSidebar}
          onSettings={() => setSettingsOpen(true)}
          onTheme={cycleTheme}
          onExport={() => downloadMarkdown()}
          onShare={() => {
            const id = actionThreadId();
            if (id) void copyShare(id, document.activeElement instanceof HTMLElement ? document.activeElement : null);
          }}
          onStop={chat.stop}
          onShowcase={() => chooseMain(SHOWCASE_ID)}
          onTemporary={() => {
            chat.setTemporaryArmed(true);
            startNew();
          }}
        />
      )}
      {shareLink && (
        <DialogFrame
          label="Share link"
          title="Share link"
          closeLabel="Close share"
          centered
          returnFocus={shareLink.returnFocus}
          onClose={() => setShareLink(null)}
        >
          <p>{shareLink.copied ? "Copied to the clipboard. The thread is stored in the link itself." : "Select the link to copy it. The thread is stored in the link itself."}</p>
          <input readOnly aria-label="Share URL" value={shareLink.href} onFocus={(event) => event.currentTarget.select()} />
        </DialogFrame>
      )}
      {settingsOpen && (
        <SettingsDialog
          settings={chat.settings}
          profiles={chat.profiles}
          onClose={() => setSettingsOpen(false)}
          onSettings={chat.updateSettings}
          onProfiles={chat.setProfiles}
          onImport={chat.importBackup}
          onExportAll={downloadBackup}
          onRestore={() => void chat.restoreShowcase()}
        />
      )}
    </div>
  );
}

function download(content: string, filename: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function slug(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "chat";
}
