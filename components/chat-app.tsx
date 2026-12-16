"use client";

import { useEffect, useState } from "react";
import { CommandPalette } from "@/components/command-palette";
import { DialogFrame } from "@/components/dialog-frame";
import { Composer } from "@/components/composer";
import { IconSidebar } from "@/components/icons";
import { SettingsDialog } from "@/components/settings-dialog";
import { Sidebar } from "@/components/sidebar";
import { EmptyState, Transcript } from "@/components/thread-view";
import { useChat } from "@/components/use-chat";
import { cx } from "@/lib/cx";
import { SHOWCASE_ID } from "@/lib/seed";
import type { ThemeSetting } from "@/lib/types";

export function ChatApp() {
  const chat = useChat();
  const [palette, setPalette] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [notice, setNotice] = useState("");
  const [shareLink, setShareLink] = useState<{ href: string; copied: boolean } | null>(null);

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
    } catch {
      /* ignore */
    }
  }, []);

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

  async function copyShare() {
    if (chat.activeThread && !chat.visible.some((message) => message.content.trim())) {
      setNotice("Send a message before sharing this thread.");
      return;
    }
    const href = chat.shareHref();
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
    setShareLink({ href, copied });
  }

  function downloadMarkdown() {
    const markdown = chat.markdownExport();
    if (!markdown || !chat.activeThread) return;
    download(markdown, `${slug(chat.activeThread.title)}.md`, "text/markdown");
  }

  function downloadBackup() {
    download(JSON.stringify(chat.exportBundle(), null, 2), "lucent-history.json", "application/json");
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
        chat.newChat();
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
        if (chat.streaming) chat.stop();
      }
      if (typing) return;
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const modalOpen = palette || settingsOpen || Boolean(shareLink);
  const modelId = chat.activeThread?.modelId || chat.settings.modelId;

  useEffect(() => {
    if (!mobileOpen) return;
    document.querySelector<HTMLElement>(".sidebar.is-mobile-open input")?.focus();
  }, [mobileOpen]);
  const themeLabel = chat.settings.theme === "dark" ? "Dark" : chat.settings.theme === "light" ? "Light" : "System";

  return (
    <div className="app-shell">
      <div className={cx("app-frame", modalOpen && "is-inert")} inert={modalOpen ? true : undefined}>
      <a
        className="skip-link"
        href="#composer-input"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("composer-input")?.focus();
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
        onSelect={(id) => {
          chat.selectThread(id);
          setMobileOpen(false);
        }}
        onNew={() => {
          chat.newChat();
          setMobileOpen(false);
        }}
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
      <main className="main-panel" inert={mobileOpen ? true : undefined}>
        <header className="topbar">
          <button type="button" className="icon-button" aria-label="Toggle sidebar" onClick={toggleSidebar}>
            <IconSidebar />
          </button>
          <div className="topbar-title">
            <strong>{chat.activeThread?.title ?? "New chat"}</strong>
            {chat.activeThread?.temporary && <span>Temporary</span>}
            {chat.demoMode && <span>Sample data</span>}
          </div>
          <button type="button" onClick={() => void copyShare()} disabled={!chat.activeThread}>
            Share
          </button>
          <button type="button" onClick={downloadMarkdown} disabled={!chat.activeThread}>
            Export
          </button>
        </header>
        {chat.demoMode && (
          <p className="demo-banner">Sample data. No provider key is configured, so replies come from the built-in demo model.</p>
        )}
        {chat.storageWarning && <p className="demo-banner">Browser storage is unavailable, so threads may not survive a reload.</p>}
        {chat.activeThread?.temporary && <p className="demo-banner">Temporary chat. This thread stays in memory until you reload.</p>}
        {notice && <p className="demo-banner">{notice}</p>}
        {chat.activeThread ? (
          <Transcript
            messages={chat.visible}
            streaming={chat.streaming}
            siblings={chat.siblings}
            onRetry={(id) => void chat.retry(id)}
            onEdit={(id, text) => void chat.editMessage(id, text)}
            onBranch={chat.switchBranch}
            onCopy={(text) => void navigator.clipboard.writeText(text)}
          />
        ) : (
          <div className="transcript">
            <EmptyState onPrompt={(text) => void chat.send(text)} />
          </div>
        )}
        <div className="composer-wrap" id="composer">
          <Composer
            modelId={modelId}
            providers={chat.providers}
            favorites={chat.settings.favoriteModelIds}
            streaming={chat.streaming}
            searchEnabled={chat.searchEnabled}
            drafts={chat.drafts}
            fileError={chat.fileError}
            enterToSend={chat.settings.enterToSend}
            onModel={chat.setModel}
            onToggleFavorite={(id) => {
              const has = chat.settings.favoriteModelIds.includes(id);
              chat.updateSettings({
                favoriteModelIds: has
                  ? chat.settings.favoriteModelIds.filter((item) => item !== id)
                  : [...chat.settings.favoriteModelIds, id],
              });
            }}
            onSearch={chat.toggleSearch}
            onAttach={(files) => void chat.addFiles(files)}
            onRemove={chat.removeDraft}
            onSend={(text) => void chat.send(text)}
            onStop={chat.stop}
            autoFocus={!chat.activeThread}
          />
        </div>
      </main>
      </div>
      {palette && (
        <CommandPalette
          threads={chat.threads}
          streaming={chat.streaming}
          onClose={() => setPalette(false)}
          onNew={chat.newChat}
          onSelect={chat.selectThread}
          onToggleSidebar={toggleSidebar}
          onSettings={() => setSettingsOpen(true)}
          onTheme={cycleTheme}
          onExport={downloadMarkdown}
          onShare={() => void copyShare()}
          onStop={chat.stop}
          onShowcase={() => chat.selectThread(SHOWCASE_ID)}
          onTemporary={() => {
            chat.setTemporaryArmed(true);
            chat.newChat();
          }}
        />
      )}
      {shareLink && (
        <DialogFrame label="Share link" onClose={() => setShareLink(null)}>
          <header>
            <h2>Share link</h2>
            <button type="button" onClick={() => setShareLink(null)}>
              Close
            </button>
          </header>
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
