"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DialogFrame } from "@/components/dialog-frame";
import { formatShortcut, useModLabel } from "@/components/use-mod-label";
import type { Thread } from "@/lib/types";

export interface CommandItem {
  id: string;
  label: string;
  hint?: string;
  group: string;
  run: () => void;
}

export function CommandPalette({
  threads,
  onClose,
  onNew,
  onSelect,
  onToggleSidebar,
  onSettings,
  onTheme,
  onExport,
  onShare,
  onStop,
  onShowcase,
  onTemporary,
  streaming,
}: {
  threads: Thread[];
  onClose: () => void;
  onNew: () => void;
  onSelect: (id: string) => void;
  onToggleSidebar: () => void;
  onSettings: () => void;
  onTheme: () => void;
  onExport: () => void;
  onShare: () => void;
  onStop: () => void;
  onShowcase: () => void;
  onTemporary: () => void;
  streaming: boolean;
}) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const mod = useModLabel();
  const items = useMemo<CommandItem[]>(() => {
    const commands: CommandItem[] = [
      { id: "new", label: "New chat", hint: formatShortcut(mod, "Shift O"), group: "Commands", run: onNew },
      { id: "showcase", label: "Open showcase", group: "Commands", run: onShowcase },
      { id: "sidebar", label: "Toggle sidebar", hint: formatShortcut(mod, "B"), group: "Commands", run: onToggleSidebar },
      { id: "theme", label: "Cycle theme", group: "Commands", run: onTheme },
      { id: "settings", label: "Settings", hint: formatShortcut(mod, ","), group: "Commands", run: onSettings },
      { id: "export", label: "Export thread as Markdown", hint: formatShortcut(mod, "Shift E"), group: "Commands", run: onExport },
      { id: "share", label: "Copy share link", group: "Commands", run: onShare },
      { id: "temp", label: "Start a temporary chat", group: "Commands", run: onTemporary },
    ];
    if (streaming) commands.push({ id: "stop", label: "Stop generating", hint: "Esc", group: "Commands", run: onStop });
    const threadItems = threads.slice(0, 40).map((thread) => ({
      id: `thread-${thread.id}`,
      label: thread.title,
      group: "Threads",
      run: () => onSelect(thread.id),
    }));
    const all = [...commands, ...threadItems];
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return all;
    return all.filter((item) => words.every((word) => item.label.toLowerCase().includes(word)));
  }, [mod, onExport, onNew, onSelect, onSettings, onShare, onShowcase, onStop, onTemporary, onTheme, onToggleSidebar, query, streaming, threads]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    setIndex(0);
  }, [query]);

  const current = items[Math.min(index, Math.max(items.length - 1, 0))];

  return (
    <DialogFrame label="Command palette" title="Commands" closeLabel="Close commands" onClose={onClose} className="palette">
        <input
          ref={inputRef}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search commands and threads"
          aria-label="Command palette"
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setIndex((value) => Math.min(value + 1, items.length - 1));
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setIndex((value) => Math.max(value - 1, 0));
            } else if (event.key === "Enter" && current) {
              event.preventDefault();
              current.run();
              onClose();
            } else if (event.key === "Escape") {
              event.preventDefault();
              onClose();
            }
          }}
        />
        <ul>
          {items.length === 0 && <li className="palette-empty">Nothing matches.</li>}
          {items.map((item, itemIndex) => (
            <li key={item.id}>
              <button type="button" className={itemIndex === index ? "is-active" : ""} onMouseEnter={() => setIndex(itemIndex)} onClick={() => { item.run(); onClose(); }}>
                <span>{item.label}</span>
                <small className={item.hint ? "kbd-hint" : undefined}>{item.hint || item.group}</small>
              </button>
            </li>
          ))}
        </ul>
        <footer>↑↓ to move · Enter to run · Esc to close</footer>
    </DialogFrame>
  );
}
