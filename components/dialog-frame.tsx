"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { WindowFrame } from "@/components/window-chrome";
import { FOCUSABLE, wrapTab } from "@/lib/focus";

export function DialogFrame({
  label,
  title,
  closeLabel,
  onClose,
  children,
  className = "dialog",
  returnFocus = null,
  centered = false,
}: {
  label: string;
  title: string;
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  returnFocus?: HTMLElement | null;
  centered?: boolean;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const returnRef = useRef(returnFocus);
  onCloseRef.current = onClose;
  returnRef.current = returnFocus;

  useEffect(() => {
    const panel = panelRef.current;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const body = panel?.querySelector(".window-scroll");
    const initial = (body ?? panel)?.querySelector<HTMLElement>(FOCUSABLE);
    (initial ?? panel)?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !panel) return;
      const items = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)];
      const next = wrapTab(items, event.shiftKey, document.activeElement);
      if (!next) return;
      event.preventDefault();
      next.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      const preferred = returnRef.current;
      const target = preferred && document.contains(preferred) ? preferred : previous;
      if (target && document.contains(target)) target.focus();
    };
  }, []);

  return (
    <div className={centered ? "overlay is-centered" : "overlay"} onMouseDown={() => onCloseRef.current()}>
      <WindowFrame panelRef={panelRef} className={className} label={label} title={title} closeLabel={closeLabel} onClose={() => onCloseRef.current()}>
        {children}
      </WindowFrame>
    </div>
  );
}
